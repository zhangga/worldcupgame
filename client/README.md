# Cocos Client

This folder is a Cocos Creator 3.x project for the WeChat mini game client.

## Open

1. Open Cocos Creator 3.8.x.
2. Choose `Open Project`.
3. Select this folder: `client/`.
4. If the editor asks to import newly added scripts, let it refresh assets.

## Startup Skeleton

T03 adds the TypeScript startup skeleton under `assets/scripts/`:

- `app/AppBootstrap.ts`: boot component, loading/error state, mock login and initial route.
- `app/AppRouter.ts`: route names and post-login route decision.
- `app/AppState.ts`: app state container.
- `services/api/`: typed API envelope, mock client, CloudBase client placeholder.
- `services/platform/`: WeChat/local platform adapter.
- `features/onboarding/` and `features/match/`: feature entry placeholders.

To preview the minimal startup page, create or open a 2D scene, add a Canvas node,
add a child node named `AppBootstrap`, attach the `AppBootstrap` component, and run Preview.
Labels are optional because the component creates fallback labels at runtime.
