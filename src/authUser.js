// Visitors who rate a stage without signing in get an anonymous Firebase
// session (see ratingsApi.js), and onAuthStateChanged reports that as a user.
// Everything that means "signed in with Google" (building, saving, the header
// chip, "Your stages") must go through this, or an anonymous rater would be
// treated as a signed-in player.
//
// Kept free of Firebase imports so components that tests mock `./firebase`
// for can still import it.
export const realUser = (user) => (user && !user.isAnonymous ? user : null);
