/*
 * Glint's public page presentation: everything a signed-out visitor sees on the arcade home, game,
 * creator, Glint Pass, Browse and genre pages, rendered from the pages' loaded data. The app renders
 * these components after it loads that data in the browser; the edge (worker/glint-pages.tsx)
 * renders the same components from the same public endpoints for crawlers. Nothing here reads
 * browser state while rendering.
 */

export {
  Cover,
  gameMeta,
  GameTile,
  genreLabel,
  PresenceBadge,
  Rating,
  SaleBadge,
} from "./public-view/GamePrimitives";
export { GameRow, GenreChips, GlintHomeView } from "./public-view/ArcadeShelves";
export {
  GLINT_PASS_CREATOR_NOTE,
  PassBandView,
  PassDetails,
  PassHeader,
  PassIncluded,
  PassOfferView,
  PassReviewButton,
  type GlintPassState,
} from "./public-view/PassViews";
export {
  BrowseHeader,
  browseLabel,
  BrowseResults,
  FollowButton,
  GlintCreatorView,
  hasBrowseFilters,
  Proofline,
  readBrowseQuery,
  type GlintCreatorChannel,
} from "./public-view/BrowseViews";
export {
  AccessActionView,
  GameCreator,
  GameHeadCopy,
  GameScreenshots,
  StageCover,
} from "./public-view/GameDetailHero";
export {
  AchievementsView,
  GameDetailSections,
  GameFactsPanel,
  LeaderboardsView,
  MoreFromCreator,
  RatingsView,
  XRayCard,
} from "./public-view/GameDetailSections";
