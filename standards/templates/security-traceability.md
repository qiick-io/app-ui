# Security traceability

How this product covers the [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/) and the [2025 CWE Top 25](https://cwe.mitre.org/top25/archive/2025/2025_cwe_top25.html) (fleet convention F42). Each row names the evidence: a test, a conformance check, an ASVS row of `docs/asvs.md` (F34) or a package control. Status is **Covered**, **Partial**, **Not applicable** or **Gap**; every Gap links its issue.

## OWASP API Security Top 10 2023

| Risk       | Name                                            | Status | Evidence                                                             |
| ---------- | ----------------------------------------------- | ------ | -------------------------------------------------------------------- |
| API1:2023  | Broken Object Level Authorization               | Gap    | <!-- policy tests per resource; conformance C77 --> #<issue>         |
| API2:2023  | Broken Authentication                           | Gap    | #<issue>                                                             |
| API3:2023  | Broken Object Property Level Authorization      | Gap    | #<issue>                                                             |
| API4:2023  | Unrestricted Resource Consumption               | Gap    | #<issue>                                                             |
| API5:2023  | Broken Function Level Authorization             | Gap    | #<issue>                                                             |
| API6:2023  | Unrestricted Access to Sensitive Business Flows | Gap    | #<issue>                                                             |
| API7:2023  | Server Side Request Forgery                     | Gap    | #<issue>                                                             |
| API8:2023  | Security Misconfiguration                       | Gap    | #<issue>                                                             |
| API9:2023  | Improper Inventory Management                   | Gap    | <!-- OpenAPI C26 both ways (F39), versioned paths (F27) --> #<issue> |
| API10:2023 | Unsafe Consumption of APIs                      | Gap    | #<issue>                                                             |

## CWE Top 25 (2025)

| Weakness | Name                                                       | Status         | Evidence                              |
| -------- | ---------------------------------------------------------- | -------------- | ------------------------------------- |
| CWE-79   | Cross-site Scripting                                       | Gap            | #<issue>                              |
| CWE-89   | SQL Injection                                              | Gap            | #<issue>                              |
| CWE-352  | Cross-Site Request Forgery                                 | Gap            | #<issue>                              |
| CWE-862  | Missing Authorization                                      | Gap            | #<issue>                              |
| CWE-787  | Out-of-bounds Write                                        | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-22   | Path Traversal                                             | Gap            | #<issue>                              |
| CWE-416  | Use After Free                                             | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-125  | Out-of-bounds Read                                         | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-78   | OS Command Injection                                       | Gap            | #<issue>                              |
| CWE-94   | Code Injection                                             | Gap            | #<issue>                              |
| CWE-120  | Classic Buffer Overflow                                    | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-434  | Unrestricted Upload of File with Dangerous Type            | Gap            | #<issue>                              |
| CWE-476  | NULL Pointer Dereference                                   | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-121  | Stack-based Buffer Overflow                                | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-502  | Deserialization of Untrusted Data                          | Gap            | #<issue>                              |
| CWE-122  | Heap-based Buffer Overflow                                 | Not applicable | memory-safe runtime (PHP, TypeScript) |
| CWE-863  | Incorrect Authorization                                    | Gap            | #<issue>                              |
| CWE-20   | Improper Input Validation                                  | Gap            | #<issue>                              |
| CWE-284  | Improper Access Control                                    | Gap            | #<issue>                              |
| CWE-200  | Exposure of Sensitive Information to an Unauthorized Actor | Gap            | #<issue>                              |
| CWE-306  | Missing Authentication for Critical Function               | Gap            | #<issue>                              |
| CWE-918  | Server-Side Request Forgery                                | Gap            | #<issue>                              |
| CWE-77   | Command Injection                                          | Gap            | #<issue>                              |
| CWE-639  | Authorization Bypass Through User-Controlled Key           | Gap            | #<issue>                              |
| CWE-770  | Allocation of Resources Without Limits or Throttling       | Gap            | #<issue>                              |
