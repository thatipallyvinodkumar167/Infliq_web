export type UserSummary = {
  id: string; username: string; name: string; avatar: string | null; isVerified: boolean; isPrivate?: boolean; accountStatus?: string;
};
export type Profile = UserSummary & { bio?: string; location?: string; website?: string | null; gender?: string | null; accountType?: 'personal' | 'creator' | 'business' };
export type Me = Profile & {
  email?: string | null; phone?: string | null; dob?: string | null; emailVerified?: boolean; phoneVerified?: boolean;
  deletionScheduledAt?: string | null; createdAt?: string;
};
export type PostType = 'post' | 'short' | 'story' | 'vision' | 'ghost_note' | 'verified_voice';
export type Visibility = 'public' | 'followers' | 'private';
export type Reaction = 'like' | 'love' | 'fire' | 'laugh' | 'clap' | 'wow';
export type Media = {
  id: string; kind: 'image' | 'video'; mime_type: string; cdn_url: string; thumbnail_url: string | null; hls_url: string | null;
  status: 'pending' | 'processing' | 'ready' | 'failed' | string;
};
export type AudioTrackRef = { id?: string | null; title?: string; artist?: string; audio_url?: string | null; startSeconds?: number | null; endSeconds?: number | null };
export type AudioTrack = { id: string; title: string; artist: string; genre: string; duration_seconds: number; audio_url: string; cover_url: string | null; usage_count: number };
/** author is null on anonymous ghost notes. Feed endpoints include the counters; GET /posts may omit them. */
export type Post = {
  id: string; author_id: string | null; type: PostType; title?: string; caption: string; hashtags: string[]; category?: string; location?: string; city?: string | null;
  lat?: number | null; lng?: number | null; visibility: Visibility; created_at: string; expires_at?: string | null; scheduled_for?: string | null;
  is_anonymous: boolean; is_archived?: boolean; views_count: string | number; duration_seconds: number | null; community_id?: string | null;
  audio_track: AudioTrackRef | null; media: Media[]; author: UserSummary | null; taggedUsers: UserSummary[];
  hideLikeCount: boolean; hideShareCount: boolean; commentsDisabled: boolean;
  likesCount?: number; commentsCount?: number; sharesCount?: number; savesCount?: number; repostsCount?: number;
  isLiked?: boolean; isSaved?: boolean; isReposted?: boolean;
};
export type Story = Post & { isOwn: boolean; hasSeen: boolean; viewersCount: number };
export type Comment = {
  id: string; post_id: string; author_id: string; parent_id: string | null; body: string; likes_count?: number; created_at: string;
  repliesCount: number; isLiked: boolean; author: UserSummary | null;
};
export type Chapter = { title: string; startSeconds: number };
export type VisionVideo = {
  id: string; title: string; description: string; category: string; hashtags: string[]; durationSeconds: number | null; chapters: Chapter[]; viewsCount: number;
  hideLikeCount: boolean; commentsDisabled: boolean; location?: string; createdAt: string; author: UserSummary | null;
  playback: { mediaId: string; status: string; hlsUrl: string | null; cdnUrl: string; thumbnailUrl: string | null; mimeType: string } | null;
  watchProgress: { positionSeconds?: number; durationSeconds?: number; completed?: boolean } | null;
};
export type Community = {
  id: string; creator_id: string; name: string; slug: string; description: string; category: string; is_private: boolean; is_nsfw: boolean; location: string | null;
  iconUrl: string | null; iconColor: string | null; coverUrl: string | null; countryCode: string | null; membersCount: number; memberPreview: UserSummary[]; moreMembersCount: number;
  isMember: boolean; isBookmarked: boolean; role: 'owner' | 'admin' | 'moderator' | 'member' | null; joinStatus: 'none' | 'pending' | 'member' | string; created_at: string;
};
export type FollowStats = { userId: string; followersCount: number; followingCount: number; isFollowing: boolean; isRequested: boolean };
export type AppNotification = {
  id: string; type: string; title: string; body: string; targetType: string | null; targetId: string | null; data: Record<string, any>; isRead: boolean; createdAt: string; actor: UserSummary | null;
};
export type EventItem = {
  id: string; title: string; description?: string; category?: string; venue?: string; city?: string; lat?: number | null; lng?: number | null; cover_url?: string | null;
  starts_at: string; ends_at?: string | null; capacity?: number | null; price_minor?: number | string | null; currency?: string; attendeesCount?: number; isBooked?: boolean; author?: UserSummary | null; organizer?: UserSummary | null; organizer_id?: string;
};
export type Debate = {
  id: string; author_id: string; topic: string; description?: string; category?: string; options: string[]; closes_at?: string | null; created_at: string;
  author?: UserSummary | null; voteCounts?: Record<number, number>; myVoteOptionIndex?: number | null; comments?: { id: string; body: string; side?: string; created_at: string; author: UserSummary | null }[];
};
export type Highlight = { id: string; title: string; cover_url?: string | null; coverUrl?: string | null; story_ids?: string[]; stories?: Story[] };
export type Hashtag = { tag: string; postsCount: number; isFollowing: boolean };
export type Session = { id: string; device_name?: string; device_type?: string; ip_address?: string; user_agent?: string; created_at: string; last_used_at?: string; isCurrent?: boolean };
export type Preferences = {
  notifications: { pauseAll: boolean; pushLikesComments: boolean; pushMessagesCalls: boolean; pushFollowersRequests: boolean; pushLiveVideo: boolean; pushRecommendations: boolean; emailNotifications: boolean };
  language: { appLanguage: string };
  accessibility: { increaseContrast: boolean; reduceMotion: boolean; autoplayVideos: boolean; showCaptions: boolean; imageDescriptions: boolean; textSize: 'small' | 'medium' | 'large' | 'xlarge' };
  dataSaver: boolean;
};
export type Privacy = { privateAccount: boolean; showActivityStatus: boolean; connectContacts: boolean; whoCanMessage: Audience; whoCanComment: Audience; whoCanTag: Audience };
export type Audience = 'everyone' | 'followers' | 'none';
export type Policy = { id: string; slug: string; title: string; subtitle: string; content: string; version: string; effectiveDate: string };
export type Ticket = { id: string; subject: string; description: string; category?: string; status: string; admin_reply?: string | null; adminReply?: string | null; created_at?: string; createdAt?: string };
export type Order = { id: string; amount_minor: number | string; currency: string; purpose: string; status: string; created_at: string; provider_order_id?: string; metadata?: Record<string, unknown> };
export type LoginResult = {
  user?: UserSummary; accessToken?: string; refreshToken?: string; sessionId?: string;
  twoFactorRequired?: boolean; challengeToken?: string; maskedTarget?: string;
  accountSelectionRequired?: boolean; selectionToken?: string; accounts?: UserSummary[];
};
