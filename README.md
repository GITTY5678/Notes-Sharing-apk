# NoteNest — Android Notes Sharing App

**NoteNest** ("Your College Study Companion") is a complete, production-buildable React Native Android application built faithfully from all 36 supplied Figma SVG designs (all 18 screens in both Light and Dark themes).

## Deliverable APK

- **Release APK**: `build-output/NotesSharingApp.apk`
- **Application ID**: `com.notenest.app`
- **App Name**: `NoteNest`
- **Version**: `2.4.0`

## Demo Credentials (Local Mode)

- **Email**: `arun.kumar@iitb.ac.in`
- **Password**: `NoteNest@123`
- You can also register a new account via **Sign Up**, reset passwords via **Forgot Password** (with local OTP preview), or tap **Continue with Demo Campus Account**.

> **Local/Demo Data Mode Notice**: Because no remote backend credentials were provided, authentication and data persistence run locally on-device using Android SQLite (`notenest.db`) and Android Keystore AES-256-GCM encrypted session storage. The repository layer (`src/database/repository.ts`) is cleanly decoupled for plugging in a remote API later.

## Implemented Screens (18 Screens, Light & Dark Themes)

### Authentication & Foundation
1. **Splash Screen** — Brand mark, animated sync progress, automatic session & onboarding routing.
2. **Onboarding** — 3-slide swipeable carousel with Skip, Next, Get Started, and persisted completion.
3. **Login** — Email/ID & password validation, visibility toggle, Forgot Password, Sign Up, Demo Campus login.
4. **Sign Up** — Full name, email, phone, department picker, live password strength meter, confirm password, honor code checkbox.
5. **Forgot Password** — 3-step stepper (Request Code → 6-digit OTP verification with resend timer → New Password update in SQLite).
6. **Notifications** — Chronological alerts, category filters, unread badges, Mark All Read, Review/Dismiss, empty state.
7. **Profile & Settings** — Live user stats, Edit Profile, My Uploads, Change Password modal, Dark Mode switch ("Obsidian Late-Night Palette" persisted across restarts), Notification preferences, AI API config, Offline storage size, Logout with confirmation.

### Notes Sharing & Study Flows
8. **Home Screen** — Search bar, interactive Pomodoro Focus Timer (15m/25m/45m/60m), AI Study Copilot banner, custom Study Subjects (`+ Add Subject`), Semester chips, Trending on Campus, Recently Added.
9. **Search Results (Explore)** — Search by title/subject/topic/author, filter by Subject/Semester/Format, Sort (Relevant/Rating/Downloads/Newest), Reset filters, Empty state.
10. **Note Details & Preview** — Interactive document preview with Page navigation & Zoom, real PDF page rendering via Android `PdfRenderer` and image preview, Verified badge, Upvote, interactive 1–5 Star Rating modal, Follow Author, tap Author → Author Profile, Bookmark toggle, Download real offline PDF.
11. **Upload Note** — Native Android document/image picker (`ACTION_OPEN_DOCUMENT` for PDF/PNG/JPG), displays filename/size/pages, Title, Subject, Semester, Topic Tags, Description, Visibility selector, persists file in app storage + SQLite, supports editing existing notes.
12. **Saved & Offline Downloads** — Bookmarked Notes, Offline Downloads, and interactive Mid-Sem Exam Plan tabs; real free storage indicator; Quick Open; remove bookmark or delete offline PDF copy with confirmation.
13. **My Uploads** — Views/Downloads/Avg. Rating stats, sort toggle, Edit metadata, Delete with confirmation, Upload shortcut.
14. **Author / Contributor Profile** — Avatar, rank badge, bio, Follow toggle, Notes Shared / Upvotes / Karma stats, Achievements, Subject Specializations filter, published notes list, Tip Karma.
15. **Edit Profile (Light & Dark)** — Real photo picker from Android storage, edit name, handle, email, phone, department, semester, bio, social/study links; persists everywhere.

### AI Study Copilot Suite
16. **AI Study Copilot Hub** — Switch active study note, Active Accelerators (Flashcards, Practice Quiz, Simplify ELI5, Cheat Sheet), interactive Q&A assistant grounded in the selected note.
17. **AI Flashcards Mode** — Flippable Q&A cards, hints, formula box, Prev/Next, Spaced Repetition self-evaluation (`Again`/`Hard`/`Good`/`Easy`) persisted to SQLite, Auto-Generate from Note, and custom flashcard creation.
18. **AI Quiz & Concept Simplifier** — Practice Quiz with MCQs, streak & score tracking, AI Tutor Breakdown & Key Takeaway, persisted `quiz_results`, plus Concept Simplifier (ELI5 Analogy, Exam Bullets, Key Formulas).

## Optional Live AI API Configuration

By default, the AI Study Copilot runs using an honest **Local Study Engine** grounded in the selected note's text. To connect a live OpenAI-compatible API without hardcoding keys in source code:
1. Open **Profile & Settings → AI Study Copilot API**.
2. Enter your Chat Completions Endpoint (e.g. `https://api.openai.com/v1/chat/completions`), API Key (stored encrypted in Android Keystore), and Model name.

## Project Structure

```text
MyApp/
├── App.tsx
├── android/app/src/main/java/com/myapp/
│   ├── NoteNestNativeModule.kt   # Native SQLite, Keystore, File Picker, Offline PDF & PdfRenderer
│   ├── NoteNestPackage.kt
│   └── MainApplication.kt
├── build-output/
│   └── NotesSharingApp.apk       # Built release Android APK
└── src/
    ├── components/               # Icons.tsx (SVG), UI.tsx
    ├── context/                  # AppContext.tsx (Theme, Auth, Live Badges)
    ├── database/                 # schema.ts (13+ SQLite tables + seed), repository.ts
    ├── native/                   # NoteNestNative.ts
    ├── navigation/               # RootNavigator.tsx, types.ts
    ├── screens/
    │   ├── ai/                   # AICopilotHubScreen, AIFlashcardsScreen, AIQuizSimplifierScreen
    │   ├── auth/                 # Splash, Onboarding, Login, SignUp, ForgotPassword
    │   ├── home/                 # HomeScreen
    │   ├── notes/                # SearchResults, NoteDetails, UploadNote, SavedOffline, MyUploads
    │   ├── notifications/        # NotificationsScreen
    │   └── profile/              # ProfileSettings, EditProfile, AuthorProfile
    ├── theme/                    # tokens.ts (Light & Dark Figma palettes)
    └── types/                    # models.ts
```

## Build Instructions

```powershell
# 1. Install JS dependencies
npm install

# 2. Type-check TypeScript
npx tsc --noEmit

# 3. Build Android Release APK
.\android\gradlew.bat -p android assembleRelease

# 4. Output APK location
# android\app\build\outputs\apk\release\app-release.apk
# Copied to: build-output\NotesSharingApp.apk
```
