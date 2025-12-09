## Lessons Learned About Layer Construction and Runtime Failures

**Initial problem:**  
We embedded domain validation inside layer construction (e.g. requiring persisted config and auth token during `CanvasClient` layer acquisition). When persistence was missing, the layer failed at acquisition time. Since layer acquisition is lazy and failure is silent, this resulted in a runtime that technically existed but could not execute any effectful atom functions, producing “nothing happens” behavior.

**Root cause:**  
Layer construction must never depend on dynamic application state (user config, token, remote API availability). Those are runtime concerns. When missing state triggers failure during layer acquisition, the entire runtime becomes unusable.

**Refactored model:**  
Layers now construct unconditional service objects. Runtime-dependent logic (config resolution, token resolution, request authentication) is deferred to method execution within those service objects. Missing configuration is expressed as normal runtime failure, not startup failure.

**Outcome:**
- The environment always initializes successfully.
- Public API functions now return typed failures instead of crashing environment creation.
- UI can trigger onboarding flows, then retry operations without rebuilding the runtime.
- Runtime atoms execute consistently because their environment is always valid.

**Core rule:**
> _Never make layer acquisition conditional on persisted state.  
> All validation belongs inside request-time execution._

