# INFLIQ web: conventions

React Native (0.88) + react-native-web + Expo Router, web only. TypeScript strict. Instagram-level polish: fast, calm, content first.

## Layout
- `app/` thin route files only: `export { default } from '@/features/x/XScreen'`. Each route is its own lazy chunk. Heavy dialogs: `React.lazy`.
- `src/features/<name>/` screens and components. `src/ui` kit, `src/api` client, `src/shell` navigation, `src/video`, `src/upload`, `src/theme`, `src/lib`.
- Import with `@/…`; Figma images from `@assets/figma/…`.

## Must follow
- Use the kit in `@/ui` (T, Tap, Button, IconButton, Field, Toggle, Chip, Tabs, Dialog, Confirm, MenuDialog, Avatar, Username, UserRow, Img, PostGrid, GridSkeleton, Skeleton, Empty, ErrorState, LoadMore, Page, Card, Row, SectionTitle, toast, brand icons) before writing your own. All text goes through `T`. Icons: `lucide-react-native` or the brand glyphs. No emoji as icons.
- Colours only from `useTheme().c` (light and dark must both work); `DarkZone` for media stages. Violet (`primary`) is the one accent. Gradients are for brand moments, not decoration. `primaryText` is for violet text or icons on a surface; `primary` is for fills.
- Links: `<Tap href="/x">` or expo-router `<Link>` around text. Never `<Link asChild><Tap>` (it crashes). Never nest a Tap inside a Tap.
- The document scrolls: do not wrap pages in ScrollView. `position: 'sticky' as any`, `'fixed' as any`, and CSS grid via `as any` are fine. A `ScrollView horizontal` is right for chip rows and rails.
- `useLayout()` for breakpoints: mobile < 768, desktop >= 1100. Check 375, 768 and 1440 wide. Mobile has a 58px fixed bottom tab bar (`Page` already leaves room).
- Data: `api.*` from `@/api/endpoints` through TanStack Query. Never call fetch directly. Lists: `useOffsetList`. Query keys: `['feed', name, …]`, `['post', id]`, `['user', username]`, `['stats', userId]`, `['comments', postId, sort]`, `['notifications']`, `['vision', …]`, `['communities', …]`.
- Post actions through `usePostActions()`, which is optimistic and syncs all caches. Follow through `FollowButton` in `@/ui/FollowButton`.
- Guests can browse. Wrap every write in `useGate()`: `gate('comment', () => …)`, which reads as "Log in to comment". Screens that need an account show an `Empty` with a Log in action when `status === 'guest'`; show skeletons while `status === 'loading'`.
- Every screen has loading (skeletons shaped like the content), empty, error-with-retry and success states. Never show fake numbers, people or content: if the API returns nothing, show the empty state.
- Forms: validate inline, keep input on failure, disable while submitting, show the server's message via `errorMessage(e)`.
- Accessibility: every icon control has a `label`; dialogs via `Dialog`; keyboard works; captions as `alt`.
- Copy: plain, short, sentence case. Buttons say what happens ("Save changes"), and the toast matches.
- Post author can be null (anonymous ghost note): show "Ghost Note", never a link or anything that identifies them. Media `owner_id` must never be displayed or logged.
- Counters may be missing (`likesCount?`): treat as 0. `hideLikeCount`, `hideShareCount` and `commentsDisabled` must be honoured.
- Only comment what the code cannot say.

## Shared components
- `PostCard`, `PostMenu`, `ReportDialog` in `@/features/feed`, `Comments` in `@/features/comments` (feed owns them).
- `VideoPlayer`, `useSound`, `useInView` in `@/video` (HLS with MP4 fallback). Only one video plays at a time.
- `uploadFile`, `pickFiles`, `videoMeta`, `validateFile`, `waitUntilReady` in `@/upload/upload`.
