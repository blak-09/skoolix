> Historical setup only. See [current production instructions](production-setup.md) before changing any settings.

# Skoolix Mumbai connection

The target is project `lztfwdbielybwuzydvwv` in `ap-south-1`. Its private `copies` bucket accepts JPEG, PNG and WebP pages up to 4 MiB each. The website currently limits one upload to 4 MiB combined and six pages. Do not rerun the schema bootstrap. Do not import the local seed.

## Email delivery

The Mumbai dashboard requires [custom SMTP](https://supabase.com/dashboard/project/lztfwdbielybwuzydvwv/auth/smtp) before template edits. Configure an approved sender and SMTP credentials directly in Supabase only after authorization. Never send credentials through chat. Keep email verification enabled.

Once SMTP is configured, set the following [email templates](https://supabase.com/dashboard/project/lztfwdbielybwuzydvwv/auth/templates). Both flows use Supabase's generated token. The website verifies the code through Supabase Auth with type `email`.

### Confirm sign up

Subject — Confirm your Skoolix email

```html
<h2>Confirm your email for Skoolix</h2>
<p>Enter this code on the Skoolix page where you requested it.</p>
<p style="font-size:26px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
<p lang="hi">ईमेल की पुष्टि के लिए यह कोड Skoolix पर डालें। इसे किसी के साथ साझा न करें।</p>
<p>If you didn't request this code, ignore this email.</p>
```

### Magic link

Subject — Your Skoolix sign-in code

```html
<h2>Sign in to Skoolix</h2>
<p>Enter this code on the Skoolix sign-in page.</p>
<p style="font-size:26px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
<p lang="hi">साइन इन करने के लिए यह कोड Skoolix पर डालें। इसे किसी के साथ साझा न करें।</p>
<p>If you didn't request this code, ignore this email.</p>
```

## Website server configuration

After approval, configure only the intended server environment for Vercel project `skoolix`. Do not expose values through NEXT_PUBLIC variables, preview branches, logs or the browser.

| Name | Source |
| --- | --- |
| SKOOLIX_PROJECT_REF | lztfwdbielybwuzydvwv |
| SUPABASE_URL | https://lztfwdbielybwuzydvwv.supabase.co |
| DATABASE_URL | Mumbai Postgres pooler connection with TLS verification and percent-encoded password |
| SUPABASE_ANON_KEY | Mumbai publishable key for Auth |
| SUPABASE_SERVICE_ROLE_KEY | Mumbai server secret for Storage, server only |
| SESSION_SECRET | Independent random server signing secret, at least 32 random bytes encoded as base64url |
| SKOOLIX_PDFTOPPM | Absolute executable path on a verified PDF-capable runtime |

Keep demo mode, insecure cookies, external AI and synthetic provider opt-ins off. A local Windows renderer path cannot be reused on a Linux deployment. Do not enable a new service or install software as part of setting these values.

## Acceptance gates

After separate permission for hosted verification, use controlled test inboxes and fabricated assignments only. Confirm signup, returning login, rejection of expired codes, logout and role restrictions. An initial school administrator and test role assignments require independent authorization. Check that a public file URL fails. Confirm that a family cannot retrieve a test copy until teacher approval and publication. Verify the reviewed scores and restrict access to the linked family. An offline simulated model response does not establish live model accuracy.
