// The letter a wallet signs to show that it is there, as page and referee write it. Only who connects a wallet needs it.
// "Sign in with Solana": wallets know a letter of this form, show it as a sign-in, and only on the page that is named in it.
// Any other form gets a warning. `page`: where the game runs, as 'https://tonyler.github.io'; `once`: a number the referee has
// drawn for this one letter and this one browser, letters and digits only; `at`: seconds.
export const letter = ({ page, address, once, at }) => `${new URL(page).host} wants you to sign in with your Solana account:\n${address}\n\nYour land, your looks and your place in Sunvale stay with this wallet. Signing costs nothing and moves nothing.\n\nURI: ${page}\nVersion: 1\nNonce: ${once}\nIssued At: ${new Date(at * 1000).toISOString()}`
