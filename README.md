# SplitSmart

### Simple expense sharing for trips, dinners, and shared plans

[![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E.svg?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![HTML](https://img.shields.io/badge/HTML-5-E34F26.svg?logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-lightgrey.svg)](LICENSE)

> Add group members, record shared expenses, and calculate fair settlements without manual maths or awkward conversations.

## Contents

- [Overview](#overview)
- [Features](#features)
- [How It Works](#how-it-works)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Calculation Method](#calculation-method)

## Overview

**SplitSmart** is a lightweight browser app for groups that share expenses. It uses no backend and saves the current group, expense history, and suggested payments in browser `localStorage`.

The app works as a simple static project and can be opened directly or hosted on GitHub Pages, Vercel, or Netlify.

## Features

| Feature | Description |
| :--- | :--- |
| Group members | Add and remove people participating in a shared expense group. |
| Expense tracking | Record descriptions, amounts, payers, and quick expense categories. |
| Automatic balances | Calculates each member's share and overall group spend. |
| Settlement suggestions | Produces a short list of transfers to clear all balances. |
| Accurate currency math | Stores and calculates rupees using whole paise. |
| Browser persistence | Keeps members and expenses saved on the current device. |
| Responsive interface | Works on desktop, tablet, and mobile screens. |

## How It Works

```text
Add group members
        ↓
Add expenses and payer
        ↓
Split the total equally
        ↓
Calculate balances
        ↓
Show suggested transfers
```

## Getting Started

### Run locally

1. Clone the repository.
2. Open `index.html` in a browser.

No build step or package installation is required.

### Optional local server

```bash
python3 -m http.server 5500
```

Then open:

```text
http://localhost:5500
```

## Project Structure

```text
split-smart/
├── index.html
├── script.js
├── README.md
└── .gitignore
```

## Calculation Method

- Every expense is split equally among active members.
- The app stores money in whole paise to reduce floating-point errors.
- Remaining paise are distributed consistently across members.
- Debtors are matched with creditors to reduce the number of settlements.
- Saved data belongs only to the current browser and device.
