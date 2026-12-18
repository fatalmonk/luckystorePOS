# Lucky Store Social Feature Patterns

Session-captured patterns from `apps/admin_web/src/features/social/` work.

## Facebook Post URL Format

Graph API `POST /{page_id}/feed` returns an id of the form `{page_id}_{post_id}`. To build a working permalink:

```tsx
`https://www.facebook.com/${fbPageId}/posts/${post_id.replace(`${fbPageId}_`, '')}`
```

Do not link to `https://facebook.com/${post_id}` — that resolves to a profile/number URL, not the page post.

## Tailwind Tokens in the Social Feature

The social screens use the warm token family even though they live in `admin_web`:

```
bg-warm-surface
bg-warm-bg
text-warm-fg
text-warm-muted
text-warm-danger
text-warm-accent
border-warm-border   ✅ correct
bg-warm-border       ✅ correct (disabled button bg)
border-warm-border-warm ❌ wrong class shape
bg-warm-border-warm       ❌ wrong class shape
```

## Mocking `useNotify` in Vitest

`NotificationContext.useNotify()` returns `{ notify }`, not the raw function. Mock accordingly:

```ts
const mockNotify = vi.fn();
mockUseNotify.mockReturnValue({ notify: mockNotify });
```

Failure to return the object shape causes runtime destructuring errors if the component actually calls `notify` during the test path.

## Mocking `useMutation` callbacks

When mocking `useMutation`, callbacks passed to the real hook are available on `mockUseMutation.mock.calls[N][0].onSuccess` / `.onError`. This lets tests simulate mutation completion without calling the real mutation fn:

```ts
const mutationOptions = mockUseMutation.mock.calls[0]?.[0];
mutationOptions?.onSuccess?.();
mutationOptions?.onError?.(new Error('boom'));
```

Keep the `?.` guards in case the component adds/removes hooks.
