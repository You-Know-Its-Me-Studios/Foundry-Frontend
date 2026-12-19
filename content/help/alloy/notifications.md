---
title: "Notifications"
description: "Choose which Alloy messages, mentions, Pulse replies, and Hubs alert you, mute a conversation, turn on browser notifications and sounds, and control Alloy email."
keywords: [notifications, alerts, mentions, mute, unmute, email, browser notifications, sounds, unread, activity, bell, on your radar]
---

Alloy tells you about new messages, mentions, Workbench observations, and Pulse activity in a few places, and you choose which of them alert you. Alloy's own notification settings ([/alloy/settings/notifications](/alloy/settings/notifications)) cover messages, mentions, Hubs, and the browser you are using. Email and the notification bell follow your Foundry [Notification Preferences](/workspace/notifications/preferences).

## Where Alerts Show Up

- **Unread counts** on **Inbox**, Hubs, and Rooms in Alloy's navigation, on the **Messages** button in the top bar, and on **Alloy** in the top bar of Foundry and Glint. Unread counts do not depend on your alert choices.
- **The notification bell** in the top bar of every app, which shows new alerting messages in Alloy and new Pulse activity.
- **On Your Radar** on Alloy's Dashboard ([/alloy](/alloy)), which gathers help and review requests, Hub invitations, conversation invitations, message requests, and the latest alerting message in each conversation.
- **Pulse's Activity tab**, for replies and forks on your posts.

## Messages and Mentions

Open [Alloy Settings](/alloy/settings) and go to **Notifications** ([/alloy/settings/notifications](/alloy/settings/notifications)). Under **Messages and Mentions**:

- **Messages** alerts you to new messages in your direct and group conversations.
- **Mentions** alerts you when someone mentions you with `@` and your handle.

If in-app Messages notifications are turned off in Foundry [Notification Preferences](/workspace/notifications/preferences), Alloy sends no message alerts, and a notice here says so.

## Hub Alerts

Under **Hubs**, each Hub you have joined has its own choice:

| Choice | What Alerts You |
| --- | --- |
| Default (Mentions Only) | Only messages that mention you |
| Messages and Mentions | Every new message in the Hub's Rooms, as well as mentions |
| Mentions Only | Only messages that mention you |
| Off | Nothing from this Hub, including mentions |

Messages and Mentions still respects the **Messages** and **Mentions** switches above. You are only alerted about Rooms you can read. **Clear Preferences for Hubs You've Left** removes choices saved for Hubs you are no longer in.

## Muting a Conversation or Room

Open a conversation's or Room's settings and choose **Mute Conversation** or **Mute Room** (or type `/mute`) to silence alerts. Choose **Unmute Conversation** or **Unmute Room** (or type `/unmute`) to turn them back on.

## Browser Notifications and Sounds

Under **This Browser** in [/alloy/settings/notifications](/alloy/settings/notifications):

- **Browser Notifications** shows a desktop notification for new alerting messages while Alloy is open in a tab you are not looking at. Your browser asks for permission the first time you turn it on. Selecting a notification opens the conversation.
- **Notification Sounds** plays a sound for those alerts (use **Play Notification Sound** to preview it).

These settings apply only to the current browser and device. With Alloy open in several tabs, you still get one notification per alert.

## Email and the Foundry Bell

Email and in-app bell choices are in Foundry [Notification Preferences](/workspace/notifications/preferences):

| Preference | In-App (Bell) | Email |
| --- | --- | --- |
| Messages: new messages and conversation activity | On unless you turn it off | Off unless you turn it on (unread mentions, direct replies, and Workbench observations after 20 minutes) |
| Alloy Pulse Activity: replies and forks on your posts | On unless you turn it off | Off unless you turn it on (opt-in and reply-only; Forks do not trigger emails) |

**Optional email** must also be turned on, and your account email verified, for any of these emails to be sent. Unread email alerts wait 20 minutes before sending, so active conversations do not spam your inbox. That 20-minute unread rule covers mentions and direct replies in messages, replies on your Pulse posts (Forks never send emails), and Workbench observations. Message emails follow the same choices as Alloy's alerts, so a muted conversation or a Hub set to Off does not email you either.

## Pulse Activity

Activity records replies and forks on your posts on [/alloy/pulse](/alloy/pulse). The Activity tab marks anything new since you last opened it. For more about Pulse, see [Pulse Stream and Follows](/help/alloy/home-feed-and-follows).
