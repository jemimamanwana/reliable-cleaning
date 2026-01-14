# Reliable Cleaning Services - Setup Guide

## 🚀 Quick Start

### Step 1: Create Supabase Project (Free Database)

1. Go to [supabase.com](https://supabase.com) and sign up/login
2. Click **"New Project"**
3. Fill in:
   - **Name:** `reliable-cleaning`
   - **Database Password:** (save this somewhere safe)
   - **Region:** Choose closest to Botswana (e.g., `eu-west-1` or `af-south-1`)
4. Click **"Create new project"** and wait ~2 minutes

### Step 2: Get Your API Keys

1. In your Supabase project, go to **Settings** → **API**
2. Copy these two values:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - **anon public** key (long string starting with `eyJ...`)

### Step 3: Create Database Tables

1. In Supabase, go to **SQL Editor**
2. Click **"New Query"**
3. Paste this entire SQL and click **"Run"**:

```sql
-- =============================================
-- PROFILES TABLE (extends Supabase auth.users)
-- =============================================
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    full_name TEXT,
    phone TEXT,
    address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- =============================================
-- BOOKINGS TABLE
-- =============================================
CREATE TABLE public.bookings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    service TEXT NOT NULL,
    date DATE NOT NULL,
    time TIME NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT NOT NULL,
    notes TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Bookings policies
CREATE POLICY "Users can view own bookings" ON public.bookings
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own bookings" ON public.bookings
    FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can update own bookings" ON public.bookings
    FOR UPDATE USING (auth.uid() = user_id);

-- Allow anonymous bookings (for guests)
CREATE POLICY "Anyone can insert guest bookings" ON public.bookings
    FOR INSERT WITH CHECK (user_id IS NULL);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================
CREATE INDEX idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX idx_bookings_status ON public.bookings(status);
CREATE INDEX idx_bookings_date ON public.bookings(date);

-- =============================================
-- AUTO-CREATE PROFILE ON USER SIGNUP
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'phone', '')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- AUTO-UPDATE TIMESTAMPS
-- =============================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_bookings_updated_at
    BEFORE UPDATE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
```

4. You should see "Success. No rows returned" - that means it worked!

### Step 4: Configure Authentication

1. Go to **Authentication** → **Providers**
2. **Email** is enabled by default
3. (Optional) Enable **Google**:
   - Go to [Google Cloud Console](https://console.cloud.google.com)
   - Create OAuth credentials
   - Add the Client ID and Secret in Supabase
4. (Optional) Enable **Facebook**:
   - Go to [Facebook Developers](https://developers.facebook.com)
   - Create an app and get credentials
   - Add them in Supabase

### Step 5: Update Your Code

1. Open `app.js`
2. Replace these lines at the top:

```javascript
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
```

With your actual values:

```javascript
const SUPABASE_URL = 'https://your-project-id.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...your-key';
```

---

## 🔷 Deploy to Vercel

### Option A: Deploy via Vercel Dashboard (Easiest)

1. Go to [vercel.com](https://vercel.com) and sign up/login
2. Click **"Add New..."** → **"Project"**
3. Click **"Upload"** (or drag your project folder)
4. Upload the `reliable-cleaning-multipage` folder
5. Click **"Deploy"**
6. Wait ~30 seconds - done! You'll get a URL like `your-project.vercel.app`

### Option B: Deploy via GitHub (Recommended for Updates)

1. Create a GitHub repository
2. Upload your project files
3. Go to [vercel.com](https://vercel.com)
4. Click **"Add New..."** → **"Project"**
5. Select **"Import Git Repository"**
6. Choose your repository
7. Click **"Deploy"**

Now every time you push to GitHub, Vercel auto-deploys!

### Option C: Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Navigate to your project
cd reliable-cleaning-multipage

# Deploy
vercel

# Follow the prompts, then deploy to production
vercel --prod
```

---

## 🔒 Configure Auth Redirect URLs

After deploying, update Supabase with your Vercel URL:

1. Go to Supabase → **Authentication** → **URL Configuration**
2. Set **Site URL** to your Vercel domain:
   ```
   https://your-project.vercel.app
   ```
3. Add to **Redirect URLs**:
   ```
   https://your-project.vercel.app/profile.html
   https://your-project.vercel.app/**
   ```

---

## 📊 View Your Data

### In Supabase Dashboard:
- **Authentication** → **Users**: See all registered users
- **Table Editor** → **bookings**: See all bookings
- **Table Editor** → **profiles**: See user profiles

### Admin Actions:
- Change booking status: Edit directly in Table Editor
- Export data: Table Editor → Export as CSV

---

## 🎨 Customization

### Change Contact Info
In `index.html`, search and replace:
- Phone: `+267 77 184 389`
- Email: `reliablecleaningbw@gmail.com`
- WhatsApp: `26777184389`

### Change Prices
In `app.js`, edit the `servicePrices` object:
```javascript
const servicePrices = {
    home: { name: 'Home Cleaning', price: 'P350', emoji: '🏠' },
    // ... edit prices here
};
```

Also update in `services.html` and `book.html`.

### Change Colors
In `styles.css`, edit the `:root` variables:
```css
:root {
    --primary: #0d9488;      /* Main teal */
    --primary-dark: #0f766e; /* Darker teal */
    --secondary: #1e3a5f;    /* Dark blue */
    --accent: #f59e0b;       /* Orange */
}
```

---

## 📱 PWA Installation

Users can install the app on their phones:
- **Android**: Chrome shows "Add to Home Screen" prompt
- **iOS**: Safari → Share → "Add to Home Screen"

---

## 🆘 Troubleshooting

### "Invalid API key"
- Double-check you copied the **anon public** key (not the service role key)
- Make sure there are no extra spaces

### Users can't sign in
- Check Supabase → Authentication → Users to see if they registered
- Check if email confirmation is required (can disable in Auth settings)

### Bookings not saving
- Check browser console for errors (F12)
- Verify the SQL tables were created correctly
- Check RLS policies are in place

### Google/Facebook login not working
- Verify OAuth credentials in Supabase
- Make sure redirect URLs are correct
- Check that providers are enabled

---

## 📞 Support

For issues with:
- **Supabase**: [supabase.com/docs](https://supabase.com/docs)
- **Vercel**: [vercel.com/docs](https://vercel.com/docs)

---

## ✅ Checklist

- [ ] Created Supabase project
- [ ] Ran SQL to create tables
- [ ] Copied API keys to `app.js`
- [ ] Deployed to Vercel
- [ ] Updated redirect URLs in Supabase
- [ ] Tested user registration
- [ ] Tested booking submission
- [ ] Updated contact information
