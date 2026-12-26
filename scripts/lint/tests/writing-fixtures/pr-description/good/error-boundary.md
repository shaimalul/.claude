## What
- Added `ErrorBoundary` and `ErrorFallback` to `ui-components`.
- The Settings and Users apps wrap their root in it.

## Why
A render error in one app showed a blank screen with no way back.

## How
The boundary sits outside the app tree, so a failing app cannot take the fallback down with it.

## Testing
- `npm test -- ui-components`: 48/48 passed.
- `npm run build`: passed. The e2e specs were not run.
