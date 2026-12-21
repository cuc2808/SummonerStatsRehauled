import { matchPath } from "react-router-dom";

const guestLinks = [
  { label: "Home", to: "/" },
  { label: "Login", to: "/login" },
  { label: "Register", to: "/register" },
];
const accountLinks = [
  { label: "Home", to: "/" },
  { label: "Main Account", to: "/main-account" },
  { label: "Account Search", to: "/account-search" },
];
const championLinks = [
  { label: "Champion List", to: "/champions" },
  { label: "Champion TierList", to: "/champions/tierlist" },
];
const profileLinks = [
  { label: "Profile", to: "/profile" },
  { label: "Edit Profile", to: "/profile/edit" },
  { label: "Customize Main Account", to: "/main-account/edit" },
];
const sectionLinks = {
  "/champions": championLinks,
  "/champions/tierlist": championLinks,
  "/leaderboards": [
    { label: "Challenger Leaderboards", to: "/leaderboards/challenger" },
    { label: "Friend Leaderboards", to: "/leaderboards/friends" },
    { label: "Your League", to: "/leaderboards/own-league" },
  ],
  "/community": [
    { label: "Forums", to: "/community/forums" },
    { label: "Events", to: "/community/events" },
    { label: "Guides", to: "/community/guides" },
  ],
  "/profile": profileLinks,
  "/profile/edit": profileLinks,
  "/main-account/edit": profileLinks,
  "/main-account": accountLinks,
  "/account-search": accountLinks,
  "/login": guestLinks,
  "/register": guestLinks,
  "/settings": [
    { label: "General Settings", to: "/settings" },
    { label: "Privacy Settings", to: "/settings/privacy" },
  ],
};
const pageNames = {
  "/": "Overview",
  "/login": "Login",
  "/register": "Register",
  "/main-account": "Main Account",
  "/account-search": "Account Search",
  "/champions": "Champions",
  "/champions/tierlist": "Champions Tier List",
  "/leaderboards": "Leaderboards",
  "/community": "Community",
  "/profile": "Profile",
  "/profile/edit": "Edit profile",
  "/main-account/edit": "Customize Main",
  "/settings": "Settings",
  "/admin": "Administration",
};

export function getNavigation(pathname, signedIn, recentSearch) {
  const accountPage = matchPath("/account/:name/:tag/:region", pathname);
  const championPage =
    pathname !== "/champions/tierlist" && matchPath("/champions/:id", pathname);
  const privateMenu =
    accountPage ||
    ["/main-account", "/account-search", "/profile", "/settings"].some(
      (path) => pathname === path || pathname.startsWith(path + "/"),
    );
  if (!signedIn && privateMenu) return { title: "Account", items: guestLinks };
  if (championPage) return { title: "Champion Details", items: championLinks };
  if (accountPage)
    return {
      title: "Recent Search",
      items: [...accountLinks, { label: "Recent Search", to: pathname }],
    };
  const parent = ["/community", "/leaderboards", "/settings"].find((path) =>
    pathname.startsWith(path + "/"),
  );
  let items =
    pathname === "/"
      ? signedIn
        ? accountLinks
        : guestLinks
      : sectionLinks[pathname] || sectionLinks[parent] || [];
  if (
    signedIn &&
    recentSearch &&
    ["/", "/main-account", "/account-search"].includes(pathname)
  ) {
    items = [...items, { label: "Recent Search", to: recentSearch }];
  }
  return { title: pageNames[pathname] || pageNames[parent] || "", items };
}
