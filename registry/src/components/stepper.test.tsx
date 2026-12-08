import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Stepper } from '@/components/stepper';
import type { StepperStep } from '@/components/stepper';
import en from '../../locales/en.json';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

afterEach(() => {
    cleanup();
});

const addSourceSteps: StepperStep[] = [
    { id: 'choose', title: 'Choose', description: 'Pick a source type' },
    { id: 'connect', title: 'Connect' },
    { id: 'review', title: 'Review' },
];

describe('Stepper', () => {
    it('is a labelled nav around an ordered list with the current step marked', () => {
        render(<Stepper steps={addSourceSteps} currentStepIndex={1} />);

        const navigation = screen.getByRole('navigation', { name: 'Progress' });
        const stepItems = screen.getAllByRole('listitem');

        expect(navigation.querySelector('ol')).not.toBeNull();
        expect(stepItems).toHaveLength(3);
        expect(stepItems[1]?.getAttribute('aria-current')).toBe('step');
        expect(stepItems[0]?.hasAttribute('aria-current')).toBe(false);
        expect(stepItems[0]?.textContent).toContain('Choose, completed');
        expect(stepItems[0]?.textContent).toContain('Pick a source type');
        expect(stepItems[2]?.textContent).not.toContain('completed');
    });

    it('shows a check mark instead of the number on finished steps only', () => {
        render(<Stepper steps={addSourceSteps} currentStepIndex={1} />);

        const [finishedStep, currentStep, upcomingStep] =
            screen.getAllByRole('listitem');

        expect(finishedStep?.querySelector('svg')).not.toBeNull();
        expect(currentStep?.querySelector('svg')).toBeNull();
        expect(currentStep?.textContent).toContain('2');
        expect(upcomingStep?.textContent).toContain('3');
    });

    it('renders no buttons when the flow does not let the user pick a step', () => {
        render(<Stepper steps={addSourceSteps} currentStepIndex={2} />);

        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('lets the user go back to a finished step, but not to the current or an upcoming one', () => {
        const handleStepSelect = vi.fn();

        render(
            <Stepper
                steps={addSourceSteps}
                currentStepIndex={1}
                onStepSelect={handleStepSelect}
            />,
        );

        const stepButtons = screen.getAllByRole('button');

        expect(stepButtons).toHaveLength(1);
        expect(stepButtons[0]?.getAttribute('type')).toBe('button');
        expect(stepButtons[0]?.textContent).toContain('Choose');

        fireEvent.click(stepButtons[0] as HTMLElement);

        expect(handleStepSelect).toHaveBeenCalledWith(0);
    });

    it('opens upcoming steps only when the flow allows them', () => {
        const handleStepSelect = vi.fn();

        render(
            <Stepper
                steps={addSourceSteps}
                currentStepIndex={0}
                onStepSelect={handleStepSelect}
                canSelectStep={(stepIndex) => stepIndex === 1}
            />,
        );

        const stepButtons = screen.getAllByRole('button');

        expect(stepButtons).toHaveLength(1);
        expect(stepButtons[0]?.textContent).toContain('Connect');

        fireEvent.click(stepButtons[0] as HTMLElement);

        expect(handleStepSelect).toHaveBeenCalledWith(1);
    });

    it('fills its container and rings only the circle of a selectable step on focus', () => {
        render(
            <Stepper
                steps={addSourceSteps}
                currentStepIndex={1}
                onStepSelect={() => undefined}
            />,
        );

        const navigation = screen.getByRole('navigation');
        const [finishedStep, currentStep] = screen.getAllByRole('listitem');
        const focusRing = 'group-focus-visible/stepper-step:ring-2';

        expect(navigation.classList.contains('w-full')).toBe(true);
        expect(
            navigation.querySelector('ol')?.classList.contains('w-full'),
        ).toBe(true);
        expect(
            finishedStep
                ?.querySelector('button > span[aria-hidden="true"]')
                ?.classList.contains(focusRing),
        ).toBe(true);
        expect(
            currentStep
                ?.querySelector('span[aria-hidden="true"].rounded-full')
                ?.classList.contains(focusRing),
        ).toBe(false);
    });

    it('takes a custom accessible name and the vertical orientation', () => {
        render(
            <Stepper
                steps={addSourceSteps}
                currentStepIndex={0}
                orientation="vertical"
                size="small"
                aria-label="Add source steps"
            />,
        );

        const navigation = screen.getByRole('navigation', {
            name: 'Add source steps',
        });

        expect(navigation.getAttribute('data-orientation')).toBe('vertical');
    });
});
