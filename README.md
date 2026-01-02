# YouTube Subscription Roulette

A simple browser extension that helps you randomly pick a channel from your YouTube subscriptions. Perfect for when you can't decide what to watch!

## Features

- Adds a "🎲 Subscription Roulette" button to your YouTube subscriptions page.
- Works on both desktop (`www.youtube.com`) and mobile (`m.youtube.com`) versions of YouTube.
- Automatically navigates to a randomly selected channel from your list.

## Installation

1. Clone or download this repository.
2. Open your browser and navigate to the extensions page:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
3. Enable **Developer mode** (usually a toggle in the top right).
4. Click **Load unpacked** and select the folder containing this project.

## How to Use

1. Go to your [YouTube Subscriptions](https://www.youtube.com/feed/channels) page.
2. Look for the floating "🎲 Subscription Roulette" button.
3. Click the button and let the extension pick a random channel for you!

## Project Structure

- `manifest.json`: Extension configuration and permissions.
- `content.js`: The main logic for finding and selecting random channels.
- `styles.css`: Styling for the roulette button.
- `icons/`: Extension icons.