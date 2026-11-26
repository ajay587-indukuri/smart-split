# SplitSmart

### Good times. Fair splits.

[![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E.svg?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![PHP](https://img.shields.io/badge/PHP-8%2B-777BB4.svg?logo=php&logoColor=white)](https://www.php.net/)
[![MySQL](https://img.shields.io/badge/MySQL-8%2B-4479A1.svg?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

> Add friends, track shared expenses, and get a simple settlement plan.

## What it does

SplitSmart is a lightweight expense-sharing app for groups. Add members, record who paid, split costs equally, and see suggested transfers that settle balances with fewer payments.

## Features

| Feature | Description |
| :--- | :--- |
| Group members | Add and remove people from a shared group. |
| Expense tracking | Record expense details, amounts, and who paid. |
| Fair split | Calculates each person's share in whole paise. |
| Settlement plan | Matches who owes with who should receive money. |
| MySQL storage | Saves shared data through the PHP API when available. |
| Static hosting fallback | Uses this browser's local storage when the PHP API is unavailable. |
| Responsive UI | Works on mobile, tablet, and desktop. |

## How it works

```text
Add group members → Record expenses → Split equally → Settle up
```

## Run with PHP and MySQL

1. Install a local PHP/MySQL stack such as XAMPP.
2. Create the database and tables by importing [`schema.sql`](schema.sql) into MySQL.
3. Place this project folder inside the PHP server's web root (for example, `htdocs`).
4. Configure the database with environment variables if your local MySQL settings differ from the defaults:

   ```text
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=splitsmart_db
   DB_USER=root
   DB_PASSWORD=
   ```

5. Start Apache and MySQL, then open the project through the local PHP server, for example:

   ```text
   http://localhost/split-smart/
   ```

## Deploy the static app

The interface can be deployed to Vercel as a static site. Since Vercel does not run this PHP endpoint, it automatically saves data in the visitor's browser instead. Browser-stored data is local to that browser and is not shared across devices.

Pushing to the connected GitHub repository triggers a Vercel deployment. `db.php` is excluded from Vercel's static output.

## Project files

```text
split-smart/
├── index.html    # App interface
├── script.js     # Expense calculations and storage
├── db.php        # Optional PHP/MySQL API
├── schema.sql    # MySQL tables
└── README.md
```

## Privacy

Local-storage mode keeps data in the current browser. MySQL mode stores group data in the configured database. Do not expose a database account with unnecessary privileges.
