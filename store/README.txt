ماركت بيتي — نسخة GitHub Pages (تُنشر داخل مجلد فرعي)
=====================================================

WHERE THESE FILES GO
  Put every file in this folder into a subfolder called "store" in the
  banda110 GitHub repo (the same repo that serves banda110.github.io).
  The address then becomes:
      https://banda110.github.io/kdp-drops-app/store/

  Or, in a new public repo named "baty-market", at the repo root:
      https://banda110.github.io/baty-market/

  Settings -> Pages -> Deploy from a branch -> main -> / (root).

WHY THIS BUILD DIFFERS FROM THE PAGES.DEV ONE
  - All links are relative, so it works under a subfolder.
  - The security policy is inside index.html as a <meta> tag, because GitHub
    Pages cannot send response headers. Same rules for scripts, styles and
    network access; only frame-ancestors and HSTS cannot be set this way.

NOTHING TO BUILD. No server, no dependencies.
The catalogue, the address and the orders come from the same Supabase project.
