# Receitas da Família: setup

Runs on GitHub Pages (the website) and Supabase (accounts, recipes, photos). No email service. The site starts empty.

## 1. Supabase
1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste everything in `schema.sql`, press **Run**. Do this once.
3. Open **Authentication > Sign In / Providers > Email**. Turn **Confirm email** OFF and save. Leave sign-ups allowed: the database already refuses anyone without an invite link.
4. Open **Settings > API Keys** and copy the **publishable** key (`sb_publishable_...`). Copy the project URL from the **Connect** button.
5. Open `config.js` in a text editor and replace the two placeholder values.
   Never put the secret key (`sb_secret_...` or `service_role`) in this file.

## 2. GitHub
1. Create a **public** repository named `receitas-da-familia`.
2. **Add file > Upload files**. Drag in the files from inside this folder, not the folder or the zip. `index.html` must be at the top level.
3. **Settings > Pages > Deploy from a branch**, choose `main` and `/ (root)`, save.
4. After a few minutes the site is at `https://YOURNAME.github.io/receitas-da-familia/`.

## 3. First visit (do this right away)
1. Open the site and create your account. **The first account becomes the administrator.**
2. Choose a password for the administrator page.
3. Create a family. Its invite link appears. Copy it and text it to your relatives.

Later, press **Command+A** (Ctrl+A on Windows) to open that page. Click an empty part of the page first if you are typing in a box.
On a phone: **Meu perfil > Página do administrador**.

## Good to know
- Anyone holding an invite link can join that family. **Gerar novo link** cancels the old link.
- Forgotten password: on the administrator page, press **Nova senha** beside the person's name, then tell them the new password.
- Free Supabase projects pause after about a week without use. Reopen it from the Supabase dashboard.
- **Backup:** on the administrator page, **Exportar tudo** downloads one .zip with every family, recipe, photo and comment. Keep a copy somewhere else too.
- **Restore:** choose that .zip and press **Importar**. It adds what is missing and never deletes or changes what is there. Sign-in accounts are not in the backup: in a brand new Supabase project, relatives need a new invite link. For recipes and comments to go back under their names, have them rejoin with the same name before you import.
- Forgot the administrator page password? Run `delete from admin_secret;` in the SQL Editor and choose a new one.
- Forgot your own sign-in password? Run this in the SQL Editor with your email and a new password:

      update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf')) where email = 'you@example.com';

## Updating a site that is already running
Recipes, photos and accounts are in Supabase, so replacing the files on GitHub does not touch them.
1. In the Supabase SQL Editor, run `atualizacao.sql`. Do **not** run `schema.sql` again.
2. In the GitHub repository, **Add file > Upload files**, drag in all the files and commit. Files with the same name are replaced.
3. Wait a few minutes and refresh the site.
