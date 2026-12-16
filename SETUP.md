# GJPBA website: setup guide

What you have: a public website + installable app (PWA) + a login-protected admin page.
Hosting is free (GitHub Pages). Data and photos live in a free Supabase project.

Folder map
- `index.html` public site, `admin.html` admin, `guide.html` help for the sangam staff, `privacy.html` privacy policy
- `js/config.js` the only file you edit (2 values)
- `supabase/setup.sql` creates everything in the database
- `manifest.webmanifest`, `sw.js`, `img/icon-*.png` make it installable and usable offline

---

## Part 1: Supabase (about 15 minutes)

1. Go to supabase.com, sign up, **New project**. Name `gjpba`, pick the region nearest to India (Mumbai), set a database password and save it somewhere safe.
2. Open **SQL Editor** > **New query**, paste the whole of `supabase/setup.sql`, press **Run**. It should say "Success".
3. Open **Authentication > Users > Add user > Create new user**. Enter the admin's email and a strong password, and tick **Auto Confirm User**. (Make one user per person who will update rates.)
4. Back in **SQL Editor**, run this with the SAME email(s):
   ```sql
   insert into public.admins (email) values ('admin-email@example.com');
   ```
   Only emails in this list can change anything. Anyone else who somehow gets an account can still do nothing.
5. **Authentication > Sign In / Providers**: switch **off** "Allow new users to sign up". (Extra safety: nobody else can even create an account.)
6. Copy the **Project URL** (from the **Connect** button) and the **publishable** key
   (from **Project Settings > API Keys**).
   Never use the `service_role` or `secret` key anywhere in this folder.
7. Open `js/config.js`, paste the two values between the quotes, save.

The anon key is meant to be public. Security comes from the rules in `setup.sql`, which were tested: visitors can only read, and only listed admins can write.

## Part 2: Put it online

1. Create a GitHub repository, upload everything in this folder (keep the folder structure), then **Settings > Pages > Deploy from a branch > main > / (root)**.
2. Open the link, check the rates page loads, then open `/admin.html` and log in.
3. In Admin, add today's rate and the ID-card programme photos (edit the seeded post and add photos).

**Strongly recommended: use a custom domain** (for example `gjpba.in`, about ₹700-1,000 a year, registered in the sangam's name). In GitHub Pages settings add it under "Custom domain" and tick "Enforce HTTPS". The Play Store app in Part 3 needs this, because it must live at the root of a domain.

## Part 3: Install on phones now, Play Store later

**Right now (free):** open the website in Chrome on Android > menu > **Install app** / **Add to Home screen**. It opens full screen like an app and shows the last rates even without internet.

**Play Store:** you wrap this same website as a Trusted Web Activity (TWA). The app always shows the live website, so rate updates never need a Play Store update.

1. Finish Part 2 with the custom domain (site at `https://yourdomain/`).
2. Go to **pwabuilder.com**, enter the website address, choose **Package for stores > Android**. Fill in the package name (for example `in.gjpba.app`), app name `GJPBA`, and let it generate. Download the zip. It contains the `.aab` file to upload and a `assetlinks.json` file.
3. Put the generated `assetlinks.json` in a folder named `.well-known` at the root of this website (`.well-known/assetlinks.json`) and upload. Add an empty file named `.nojekyll` at the root, otherwise GitHub Pages hides folders starting with a dot. This proves the app and website belong together; without it the app shows a browser address bar.
4. **Google Play Console** (play.google.com/console): one-time registration fee (about US$25). Create the app, upload the `.aab`, and fill in:
   - Privacy policy URL: `https://yourdomain/privacy.html`
   - Data safety form: collects no user data
   - Store listing: description in Tamil and English, 512x512 icon (`img/icon-512.png`), at least 2 phone screenshots, a 1024x500 banner
5. **Check Google's current rules for new developer accounts before you promise a date.** Personal accounts created recently have been required to run a closed test with a minimum number of testers for a couple of weeks before production release, and organization accounts need a D-U-N-S number. Ask 15-20 jewellers in the sangam to be testers, then apply for production.

## Everyday use

- Rates: `admin.html` > Rates > Publish. Warns if the change is over 3%.
- Meetings/activities: Posts > New post. Untick "Show on website" to keep a draft.
- Staff instructions in Tamil and English: `guide.html`.
- Forgot admin password: Supabase > Authentication > Users > the user > Send password recovery, or set a new one there.

## Notes

- The photo limit is 5 MB each (the admin page shrinks phone photos automatically). Supabase free plan gives 1 GB of photo storage and a free project pauses after a week of no activity, so open the site at least weekly (rates are posted daily, so this is not an issue in practice), or move to the paid plan later.
- Everything published (except drafts) is public. Never type confidential meeting points in the admin.
- When you change site files later and want phones to refresh the saved copy, change `CACHE = 'gjpba-v1'` in `sw.js` to `v2`.
