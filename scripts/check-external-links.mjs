#!/usr/bin/env node
/**
 * Drift check: each JSX/HTML element with target="_blank" must set
 * rel="noopener noreferrer" on that same element (or use `@qiick/external-link`).
 *
 * Walks the TypeScript AST so anchors nested in JSX prop expressions and
 * attributes after quoted braces are still checked.
 *
 * Scope: `registry/src` by default. Pass a directory to scan another tree in this
 * repo; product apps are not gated until a sync entry point exists.
 *
 * Usage:
 *   node scripts/check-external-links.mjs
 *   node scripts/check-external-links.mjs path/to/src
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.resolve(
    process.argv[2] ?? path.join(root, 'registry/src'),
);

/**
 * @param {ts.JsxAttributeValue | undefined} initializer
 * @param {ts.SourceFile} sourceFile
 */
function attributeStringValue(initializer, sourceFile) {
    if (initializer === undefined) {
        return null;
    }

    if (
        ts.isStringLiteral(initializer) ||
        ts.isNoSubstitutionTemplateLiteral(initializer)
    ) {
        return initializer.text;
    }

    if (
        !ts.isJsxExpression(initializer) ||
        initializer.expression === undefined
    ) {
        return null;
    }

    const expression = initializer.expression;

    if (
        ts.isStringLiteral(expression) ||
        ts.isNoSubstitutionTemplateLiteral(expression)
    ) {
        return expression.text;
    }

    return expression.getText(sourceFile).trim();
}

/**
 * @param {string | null} value
 */
function expressionIsBlankTarget(value) {
    if (value === null) {
        return false;
    }

    const trimmedValue = value.trim();

    return (
        trimmedValue === '_blank' ||
        trimmedValue === '"_blank"' ||
        trimmedValue === "'_blank'" ||
        trimmedValue === '`_blank`'
    );
}

/**
 * @param {string | null} value
 */
function expressionIsNoopenerNoreferrer(value) {
    if (value === null) {
        return false;
    }

    const trimmedValue = value.trim();

    return (
        trimmedValue === 'noopener noreferrer' ||
        trimmedValue === 'noreferrer noopener' ||
        trimmedValue === '"noopener noreferrer"' ||
        trimmedValue === "'noopener noreferrer'" ||
        trimmedValue === '"noreferrer noopener"' ||
        trimmedValue === "'noreferrer noopener'" ||
        trimmedValue === '`noopener noreferrer`' ||
        trimmedValue === '`noreferrer noopener`'
    );
}

/**
 * @param {ts.JsxOpeningLikeElement} element
 * @param {ts.SourceFile} sourceFile
 */
function elementHasBlankTarget(element, sourceFile) {
    for (const property of element.attributes.properties) {
        if (!ts.isJsxAttribute(property)) {
            continue;
        }

        if (property.name.getText(sourceFile) !== 'target') {
            continue;
        }

        if (
            expressionIsBlankTarget(
                attributeStringValue(property.initializer, sourceFile),
            )
        ) {
            return true;
        }
    }

    return false;
}

/**
 * @param {ts.JsxOpeningLikeElement} element
 * @param {ts.SourceFile} sourceFile
 */
function elementHasNoopenerNoreferrer(element, sourceFile) {
    for (const property of element.attributes.properties) {
        if (!ts.isJsxAttribute(property)) {
            continue;
        }

        if (property.name.getText(sourceFile) !== 'rel') {
            continue;
        }

        if (
            expressionIsNoopenerNoreferrer(
                attributeStringValue(property.initializer, sourceFile),
            )
        ) {
            return true;
        }
    }

    return false;
}

/**
 * @param {string} filePath
 * @param {string} source
 * @param {string[]} findings
 */
function checkFile(filePath, source, findings) {
    const scriptKind = /\.tsx?$/.test(filePath)
        ? filePath.endsWith('x')
            ? ts.ScriptKind.TSX
            : ts.ScriptKind.TS
        : filePath.endsWith('x')
          ? ts.ScriptKind.JSX
          : ts.ScriptKind.JS;
    const sourceFile = ts.createSourceFile(
        filePath,
        source,
        ts.ScriptTarget.Latest,
        true,
        scriptKind,
    );

    /**
     * @param {ts.Node} node
     */
    function visit(node) {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            const tagName = node.tagName.getText(sourceFile);

            if (
                tagName !== 'ExternalLink' &&
                elementHasBlankTarget(node, sourceFile) &&
                !elementHasNoopenerNoreferrer(node, sourceFile)
            ) {
                const { line } = sourceFile.getLineAndCharacterOfPosition(
                    node.getStart(sourceFile),
                );
                findings.push(
                    `${path.relative(root, filePath)}:${line + 1}: target="_blank" without rel="noopener noreferrer"`,
                );
            }
        }

        ts.forEachChild(node, visit);
    }

    visit(sourceFile);
}

/**
 * @param {string} directory
 * @param {string[]} findings
 */
function walk(directory, findings) {
    if (!fs.existsSync(directory)) {
        console.error(`check-external-links: missing ${directory}`);
        process.exit(1);
    }

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            walk(fullPath, findings);
            continue;
        }

        if (!/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
            continue;
        }

        if (fullPath.endsWith(`${path.sep}external-link.tsx`)) {
            continue;
        }

        checkFile(fullPath, fs.readFileSync(fullPath, 'utf8'), findings);
    }
}

const findings = [];
walk(sourceRoot, findings);

if (findings.length > 0) {
    console.error('check-external-links: failures:\n');
    console.error(findings.map((finding) => `  ${finding}`).join('\n'));
    console.error(
        '\nUse @qiick/external-link or set rel="noopener noreferrer" on each element.',
    );
    console.error(
        'Scope: app-ui registry/src (or an explicit path). Not a product gate yet.',
    );
    process.exit(1);
}

console.log(
    `check-external-links: ok (${path.relative(root, sourceRoot) || sourceRoot})`,
);
