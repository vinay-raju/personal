# Connect Gmail to Daymark

Daymark can show your Gmail inbox's unread-message count and the five most recent message headers. It requests only the `gmail.metadata` scope and asks for sender, subject, date, and label metadata. It does not request message bodies, attachments, send permission, or mail modification permission.

The connection is opt-in and manual. Daymark loads Google's Identity Services script only after you press a Gmail connection button. The access token and returned message headers exist in page memory only; they are not placed in local storage, backups, IndexedDB, or the repository. Closing or reloading the page clears them. Refreshing requires a user action. The integration does not run in the background and does not work offline.

## Configure your own Google OAuth client

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the Gmail API.
2. Configure the Google Auth Platform consent screen and the app details shown to users. While the app is in testing mode, add the Google account you will use as a test user.
3. Create an OAuth client with application type **Web application**.
4. Add every origin where you will open Daymark under **Authorized JavaScript origins**. Use the origin only, with no repository path. For local work with `python -m http.server 8000`, add `http://localhost` and `http://localhost:8000`. Add your GitHub Pages origin (for example, `https://your-name.github.io`) and any custom domain origin you actually use.
5. Copy the **Client ID** ending in `.apps.googleusercontent.com`. Do not copy or use the client secret; this browser-only token flow does not need one.
6. Open Daymark over HTTPS or `localhost`, go to **Settings → Gmail inbox**, paste the Client ID, and save it. Press **Connect Gmail**. The first press loads Google's authorization library; press again to open Google's account and consent flow.
7. After consent, Daymark loads the unread count and five recent inbox headers. Use **Refresh inbox** when you want an update.

The Client ID is public app configuration and is stored in Daymark's normal settings data so it remains on this device; it may appear in a Daymark backup. It is not an access token or secret. Do not paste a client secret into Daymark.

## Google verification and consent

Google classifies `gmail.metadata` as a restricted Gmail scope. The consent screen will describe the access requested. An app using restricted scopes may need Google's OAuth verification for public use; an app left in testing mode is limited to the test users configured in Google Cloud. A personal setup may show an unverified-app warning until the project is verified. Daymark cannot bypass Google's consent or verification requirements.

If you disconnect while a page session is open, Daymark clears its in-memory token and asks Google to revoke it. If the page has already closed, manage any remaining grant in your [Google Account third-party connections](https://myaccount.google.com/connections). Removing Daymark's saved Client ID from Settings does not remove Google's account-side consent by itself.

## Official references

- [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Google OAuth client ID setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)
- [Gmail API scope classifications](https://developers.google.com/workspace/gmail/api/auth/scopes)
- [Gmail messages list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list)
- [Gmail messages get and metadata format](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/get)
