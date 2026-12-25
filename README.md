# Mission Classes — Website Live Karne Ke Steps

Ye website **Vercel** par free live hogi, link aisa milega: `mission-classes.vercel.app`
Database **Supabase** (free) mein rahega, taaki data har device par same dikhe.

---

## Step 1: Supabase project banao (database)

1. https://supabase.com kholo aur login karo (NGO wali website wala hi account chalega).
2. **New project** banao. Name: `mission-classes`. Database password kuch bhi rakho aur note kar lo. Region: Mumbai (ap-south-1) choose karo.
3. Project banne mein 1–2 minute lagenge.
4. Left side mein **SQL Editor** kholo (teesra icon, `>_` wala), **+ New** par click karo.
5. Zip ke andar wali `supabase-schema.sql` file ka saara text copy karke paste karo, phir **Run** dabao. **Success** dikhna chahiye.
6. Upar **Connect** button par click karo. Wahan **Project URL** milega (`https://` wala link) — ye baad mein lagega, copy karke rakh lo.
7. Secret key ke liye: left side neeche **gear (Settings)** → **API Keys** → **Secret keys** mein `sb_secret` se shuru hone wali key copy karo.
   - Dhyan do: `sb_publishable` wali key galat hai, humein **secret** wali chahiye.
   - Key kisi ko mat bhejo, screenshot mein bhi mat dikhao.

## Step 2: GitHub par files upload karo

1. Laptop par zip file par **right click → Extract All** karo. Ek folder banega.
2. https://github.com kholo, login karo, upar right mein **+** → **New repository**.
3. Repository name: `mission-classes`, phir neeche hare **Create repository** button par click karo.
4. **uploading an existing file** wale neele link par click karo.
5. Folder ke andar wali **saari files aur api folder** ek saath kheench kar (drag karke) page par chhodo.
   - **Zip file upload nahi karni**, andar wali files upload karni hain.
   - **api folder ko folder ki tarah hi upload karo**, uske andar wali `app.js` aur `_db.js` files bahar mat nikalo. Folder na jaye toh pehle baaki files commit karo, phir **Add file → Upload files** se api folder drag karo.
   - File ka naam **vercel.json** hi hona chahiye. `vercel (1).json` ho gaya toh use hata kar sahi naam wali file dobara upload karo.
6. Neeche hare **Commit changes** button par click karo.

## Step 3: Vercel par live karo

1. https://vercel.com kholo, **Continue with GitHub** se login karo.
2. Upar right mein **+ Create New → Project** par click karo.
3. `mission-classes` repo ke saamne **Import** par click karo.
4. **Deploy dabane se pehle** **Environment Variables** kholo aur ye teen cheezein dalo (**+ Add More** se nayi line banti hai):

   | Key | Value |
   |---|---|
   | `SUPABASE_URL` | Supabase ka Project URL (`https://` wala link, sirf link, usse pehle kuch nahi) |
   | `SUPABASE_SERVICE_KEY` | Supabase ki **secret** key (`sb_secret` wali) |
   | `SUPER_ADMIN_PASSWORD` | Super Admin ka password jo tum rakhna chahte ho |

   - Key ke naam bilkul sahi likho, ek letter bhi galat hua toh website kaam nahi karegi.
   - Password code mein kahin nahi hai, sirf yahin dalna hai. Password kisi ko mat batao.
5. Ab neeche **Deploy** button par click karo.
6. 1 minute mein website live ho jayegi. **Visit** par click karo — wahi link sabko bhej sakte ho.

## Step 4: Website use karo

1. Website kholo → **Login as Super Admin** → apna password dalo.
2. **Teachers** tab mein teacher add karo (username aur password teacher ko bata do).
3. **Students** tab mein **Add Student** karo — naam, standard, monthly fee, phone number aur security PIN. PIN student ko bata do.
4. Student **Student Login** mein phone number aur PIN dal kar apni fee, notice, attendance, photos, test results dekhega aur leave application bhej sakega.
5. Fee ke liye student card par **Fee / Add Month** — month choose karke paid mark karo. Aadhi fee aayi ho toh amount dal do, bachi hui fee khud dikhegi.
6. Attendance standard wise hai — standard choose karke P (green) / A (red) mark karo.

## Dhyan rakhna

- GitHub, Vercel aur Supabase ke login yaad rakho. Bhool jao toh **Forgot password** se email se reset ho jayega.
- Secret key aur password kisi ko mat bhejo.
- Baad mein website mein kuch badalna ho toh GitHub par file badlo, Vercel khud dobara live kar dega.
