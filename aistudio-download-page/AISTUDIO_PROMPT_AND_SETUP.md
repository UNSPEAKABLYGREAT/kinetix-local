# Deploying the Kinetix Local ($5 Download Page) in Google AI Studio

This folder contains a **100% self-contained single-file React + Tailwind CSS storefront** (`App.tsx`) built specifically for **Google AI Studio Build** (`https://aistudio.google.com/apps`).

## 1. Quick Use in Google AI Studio
1. Open [Google AI Studio](https://aistudio.google.com/) and create a new **Build** React app (with Tailwind CSS + `lucide-react` enabled).
2. Replace the generated `App.tsx` with the full contents of `aistudio-download-page/App.tsx`.
3. Preview directly in Google AI Studio or share/deploy via Google Cloud Run right from AI Studio!
   *(You can also preview this exact storefront locally right now at `http://localhost:5174/?download=1`!)*

---

## 2. Hook Up Your Real $5 Payment & Installers (2 Minutes)
Inside `STORE_CONFIG` and `PLATFORM_DOWNLOADS` at the top of `App.tsx`:

1. **Set Your Real $5 One-Time Checkout URL:**
   - Replace `checkoutUrl` with your **Stripe Payment Link**, **Gumroad**, **LemonSqueezy**, or **Razorpay** URL priced at **$5 one-time**.
   - Configure your payment provider’s **Success Redirect URL** to:
     `https://<your-deployed-url>/?unlocked=1&license=KX-2026`
     (or email customers a license code starting with `KX-` so they can unlock downloads on any computer/phone anytime).

2. **Host Your Binaries (GitHub Releases / Cloudflare R2 / S3):**
   - **Android (`.apk`):** Upload `KinetixLocal.apk` (`102.01 MB`, already built & signed in this repository root!) to GitHub Releases or R2 and paste its direct URL into `PLATFORM_DOWNLOADS[0].downloadUrl`. *(When testing locally at `http://localhost:5174/?download=1`, `KinetixLocal.apk` can be downloaded directly too!)*
   - **Windows (`.exe`) & macOS (`.dmg`):** Package the `kinetix-local/dist` production bundle with Electron or Tauri (`npm --prefix kinetix-local run build`), upload the `.exe` and `.dmg` installers alongside your APK release, and paste their URLs into `PLATFORM_DOWNLOADS[1].downloadUrl` and `PLATFORM_DOWNLOADS[2].downloadUrl`.
