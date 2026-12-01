# Fahrratte: plan, feature overview and tech survey

Plan as of 1 December 2026 (ride channels added the same day). Living version: the Fahrratte plan doc.

## Summary

Build Fahrratte as a single TypeScript app (Next.js + Payload CMS + Better Auth + Postgres/PostGIS) on Vercel's Frankfurt region, not on an existing community platform: none of the non-PHP options (Mobilizon, Discourse, NodeBB) runs on Vercel or has the per-source opt-in/opt-out model you want.

- **People first.** The audience is beginners, leisure riders and people rethinking their mobility: ask for company, find a commute buddy, extend your range, get repair help.
- **Rides first.** Phase 1 is a ride board with help requests, routes, groups, a Telegram bot and a read-only MCP server, plus full export and delete from day one.
- **Exports in, links out.** Members bring their own GDPR data exports (Strava ZIP, Komoot GPX, Garmin FIT) and we keep only the GPS tracks they pick; for planning, training, repairs and trains we link out to the platforms that do it best.
- **Rides are planned in ride channels.** Telegram groups per interest, starting point or destination, where a bot turns "Saturday 10:00 at Ostkreuz?" and "bin dabei" into a ride and an attendance list after one tap. This is built first.
- **Telegram carries chat, WhatsApp gets links.** WhatsApp's Groups API caps bots at 8 participants, so WhatsApp gets a 1:1 RSVP bot, a Channel and rich share links.
- **Verified without names.** The German Online-Ausweis (and from January 2027 the "d-you" EUDI wallet) can confirm "unique adult" without handing us a name.
- **No points, ever.** Trust comes from verification and shared rides, not scores.

## Principles

Fahrratte is for leisure riders, beginners and people rethinking how they get around, not for performance athletes. Every feature and every dependency is checked against these six rules before it goes in.

1. **Chats live their own life; the website is the shared memory.** Groups keep chatting wherever they already are. A Fahrratte bot or agent can read along, spot a ride date, a change, news or a new group forming, and ask in the chat whether it may post that to fahrratte.de. Only what the people involved approve reaches the website or the community database; everything else in the chat stays in the chat and is never stored. People and their agents or bots are first-class members through any conversational interface: finding rides, RSVPs, asking for company, exporting and leaving all work without ever logging into the website.
2. **Exports in, links out.** We rarely call remote APIs. Members bring their own data as the export files every platform must hand them under GDPR (Art. 20), and we take only what we need, such as a route's GPS track. For everything else we link out to the dedicated platform instead of rebuilding it. Removing an import is one click; leaving deletes or hands back everything.
3. **Pseudonymous by default.** Members appear under a handle. A real name exists only if the member stores it privately, and it is never shown, exported to others, or sent to a third party.
4. **Trust without points.** No points, badges, streaks, leaderboards or levels. Trust comes from verification ("this is a real, unique person"), from who you've ridden with, and from plain counts the member chooses to show ("rode 12 group rides this year").
5. **Boring, portable tech.** TypeScript first, PostgreSQL, open standards (GPX, FIT, ActivityPub, MCP, iCal). Anything we run can be self-hosted from one repository.
6. **No PHP anywhere.** Not in the app, not in a dependency, not in a self-hosted side service (this rules out Discourse-alternatives like Flarum and phpBB, Nextcloud, WordPress, Matomo, Mautic and most PHP-based Stadtradeln-style tooling).

## Personas and use cases

Eight kinds of people carry the platform, with beginners and mobility rethinkers first; the use cases below extend your brief and are numbered so we can refer to them later.

| Persona | Who | What they want from Fahrratte |
| --- | --- | --- |
| Beginner | Owns a bike, rarely rides, unsure about traffic, distance or fitness | A slow, friendly first ride and someone to ask silly questions |
| Mobility rethinker | Drives or takes transit to work, wonders if the bike could work | A commute buddy for the first weeks, a safe route, bike + train ideas |
| Newcomer | Moved to a city, knows nobody | Find a ride this week without signing up for five apps |
| Leisure regular | Rides at weekends, maybe uses Komoot or Strava | Company, new routes, longer rides; keep their data where it is |
| Helper | Knows how to fix a chain, knows the good routes | Help others nearby, host a no-drop ride, without becoming a "power user" |
| Ride host or group | A neighbourhood crew, a commuter collective, a club | Announce once, reach the chat crowd, know who is coming |
| Advocate | Cares about Stadtradeln, infrastructure, safe routes | Pool kilometres and route notes as evidence |
| Agent user | Talks to Claude or another assistant | "Find me an easy 30 km ride from Berlin into Brandenburg on Saturday" and join it |

### Discover and join

1. **UC1 Browse without an account.** See public rides, routes and groups on a map and a list, filtered by place, date, distance, pace, surface and bike type.
2. **UC2 Join in under a minute.** Sign up with a passkey, email magic link, or straight from a Telegram/WhatsApp chat; pick a handle; no real name asked.
3. **UC3 Set your riding profile.** Home area (coarse, never an address), typical pace, bike types, languages, what you're looking for (company, training, commuting buddies, touring).

### Social rides

4. **UC4 Announce a ride.** Host picks or imports a route (Komoot, GPX, Strava route), sets meeting point, time, pace band, "no-drop" flag, max participants, visibility (public, group, invite link).
5. **UC5 Fan out the announcement.** One click posts the ride to linked Telegram groups and WhatsApp channels with an RSVP button or link; updates and cancellations follow automatically.
6. **UC6 RSVP from anywhere.** Website, Telegram inline button, WhatsApp reply, iCal subscription, or an agent via MCP.
7. **UC7 Ride-day logistics.** Waitlist, reminder the evening before, weather note, last-minute changes, optional opt-in live location for the duration of the ride only.
8. **UC8 After the ride.** Participants can attach their own recorded track (from Strava, a FIT upload, or a wearable sync) to the ride, share photos, and say thanks. Nothing is attached without each rider's opt-in.
9. **UC9 Recurring rides.** "Every Tuesday 18:30 from the Hauptbahnhof" with per-occurrence changes.

### Routes and knowledge

10. **UC10 Import routes.** From a Komoot share link or GPX export, a Strava route, or a file upload (GPX, FIT, TCX).
11. **UC11 Export routes.** As GPX/FIT, as a Komoot-ready file, or to a device (Garmin Connect Courses, Wahoo) where the APIs allow.
12. **UC12 Collective route library.** Routes tagged by surface, difficulty, scenery, family-friendly, café stops; comments and condition reports ("bridge closed until March").
13. **UC13 Place notes.** Pin hazards, good cafés, repair stations, safe bike parking. Feeds advocacy (UC17).

### Groups and conversation

14. **UC14 Groups.** Create a group, invite members, shared calendar and route library, roles (host, moderator).
15. **UC15 Discussions.** Threaded posts per group and per city; bridged to a Telegram group so people can reply where they are.
16. **UC16 Direct contact without leaking numbers.** Message another member on the site or via a bot relay, without either side seeing a phone number.

### Advocacy and data

17. **UC17 Stadtradeln team.** Form a Fahrratte team for your municipality's Stadtradeln campaign, see the team's shared kilometres, and (where possible) push your rides into your Stadtradeln account.
18. **UC18 Personal ride history.** Your own dashboard of rides, distance, places, who you rode with. Private by default; nothing is ranked against others.
19. **UC19 Opt-in research pool.** Donate anonymised route segments to a city or advocacy dataset, with a per-dataset consent you can revoke.

### Identity and trust

20. **UC20 Link social profiles.** Show Strava, Komoot, Instagram, Mastodon, Bluesky links on your profile, each proven by OAuth or a verification link, each hideable.
21. **UC21 Get verified privately.** Prove you're a real, unique adult (and optionally a local) without the platform storing or showing your name. Others see only "verified".
22. **UC22 Safety.** Block, report, host-only participant lists, women/FLINTA-only rides as a ride setting, emergency contact stored only on your device or encrypted.

### Agents and portability

23. **UC23 Use Fahrratte through an AI agent.** Search rides, RSVP, create a ride from a route, summarise a group's week, via an MCP server with scoped OAuth.
24. **UC24 Take everything out.** One-click export of all your contributions and connected data (JSON + GPX/FIT + media) at any time.
25. **UC25 Leave cleanly.** Disconnect any source with "stop" or "stop and delete"; delete the account and get a deletion receipt; your contributions in shared spaces become "former member" or are removed, your choice.
26. **UC26 Self-host.** A group or a city runs its own Fahrratte instance from the same repository, and members can move between instances with their export.

### Everyday mobility and help

These are the core of the project for beginners and leisure riders, and they rely on people, not data.

27. **UC27 Ask for company.** Post "looking for someone to ride with from Pankow to Mitte, weekdays 7:45" or "anyone up for an easy lake loop Sunday?". Matching uses coarse areas and time windows; replies are private until both agree.
28. **UC28 Commute buddy.** Pair up or form a small group for a recurring commute, for the first weeks or for good. No addresses, only start/end cells and a meeting point.
29. **UC29 Extend your range.** Step-up ride series ("15 to 50 km in six weeks") with no-drop hosts, café stops and bail-out points at train stations. Progress is yours to see, never ranked.
30. **UC30 Ask for repair help.** Post a problem with a photo ("chain skips in high gears"); helpers nearby answer or meet up. Link out to repair cafés, bike shops, self-service repair stations and good video guides.
31. **UC31 Rethink my mobility.** A gentle guide: try one trip a week by bike, combine bike and train, borrow a cargo bike, test an e-bike. Each step links out to the service that does it (rail operator, free cargo-bike libraries, bike sharing).
32. **UC32 First-ride buddy.** Experienced members offer to ride a beginner's first route with them; beginners can ask for one.
33. **UC33 Lend and borrow.** Members lend a pump, a trailer, a child seat or a cargo bike to people nearby.
34. **UC34 Where to go next.** A curated, local directory of link-outs: route planners, bike shops, repair cafés, cycling courses, ADFC groups, Critical Mass dates, Stadtradeln.

### Bots that read along

35. **UC35 Ask before posting.** A bot added to a group chat notices "Sunday 10:00, lake loop, who's in?" and replies: "Shall I put this on fahrratte.de as a public ride? \[Yes, public\] \[Group only\] \[No\]". Only the author's (or a group admin's) yes publishes it, under their handle.
36. **UC36 Keep it current.** When the chat moves the ride to 11:00 or cancels it, the bot proposes the update to the ride's host and applies it after a tap.
37. **UC37 Spot new groups and news.** "We should do this every Tuesday" or a shared article becomes a suggested group, recurring ride or news post, again only after the people involved agree.

### Ride channels

38. **UC38 Join a ride channel.** Channels exist for an interest ("gravel", "family rides", "after-work"), a starting point ("Pankow", "Ostkreuz") or a destination ("Müggelsee", "Werder"). Joining the Telegram group joins the channel; the website lists every public channel and links to its group.
39. **UC39 Plan a ride in the chat.** Anyone floats an idea; the channel settles day and time (a native poll when there are options), meeting point, route link and waypoints. The bot keeps one ride card per ride current, so nobody has to scroll back to find what was decided.
40. **UC40 Say it plainly.** "Bin dabei", "I'll join at the bakery", "muss leider absagen" update a member's attendance after one tap, without commands, the website or an account set up beforehand.

How it works is designed in *Ride channels: planning rides in the chat* below. In short: commands, buttons, polls and reactions are explicit acts and apply directly; anything the bot infers from plain text is shown as a proposal and applies only after the right person taps yes. The bot keeps no copy of the chat. WhatsApp can't host this in normal groups, because its Groups API stops at 8 participants, so WhatsApp users forward a message to the 1:1 bot instead (Phase 2).

## Prior art: who already does this

Most single use cases already exist somewhere, but nobody serves beginners across clubs, chats and cities with a consent-first data model. The strongest lessons: buddy schemes work when a human does the matching, ADFC and WhatsApp already cover tour listings and event RSVPs, and repair and lending data already lives in OpenStreetMap and existing networks. This was a quick search on 1 December 2026, not a market study.

| Use cases | Who does it today | What we learn | Where Fahrratte fits |
| --- | --- | --- | --- |
| Social rides (UC4–UC9) | [ADFC Radtouren- und Veranstaltungsportal](https://www.adfc.de/fileadmin/user_upload/Expertenbereich/Gliederungsrelaunch_und_RVP/Konzept_und_Aufbau_Radtouren-_und_Veranstaltunngsportal_Stand_November_2018_1.4.pdf) (touren-termine.adfc.de, entered by ADFC tour leaders, CSV/XML export); [Strava Events tab](https://9to5mac.com/2026/07/09/strava-gets-an-events-tab-with-upcoming-races-group-runs-more/) (July 2026); [Ride with GPS club tools](https://ridewithgps.com/cycling-clubs); small apps such as Flokk, Grupetti, Link My Ride | Tour listings exist, but they belong to a club or to a fitness app | Show ADFC tours next to ours as link-outs (ask ADFC for a feed); be the cross-club, beginner-first board |
| Chat-native events (UC5, UC6) | [WhatsApp Events](https://about.fb.com/news/2026/11/whatsapp-events-brings-people-together-beyond-the-group-chat/) (Nov 2026): shareable event links, RSVP without the app, phone numbers hidden from strangers | WhatsApp now handles RSVPs inside groups itself | Let a ride carry its WhatsApp event link; don't fight it, mirror it after asking (UC35) |
| Ride with me, commute buddies, first ride (UC27, UC28, UC32) | [BikeLoud PDX Bike Buddy](https://bikeportland.org/2025/09/02/portlands-bike-buddy-program-is-flourishing-thanks-to-clean-energy-fund-grant-396504) (about 70 matches, a paid coordinator matches by hand and joins the first meet-up); [UCL Bike Buddy](https://www.ucl.ac.uk/sustainable/bike-buddy-scheme); [City of Sydney free 1:1 guided rides](https://www.cityofsydney.nsw.gov.au/transport-parking/book-free-guided-bike-ride-cycling-lesson); app attempts [MatchMyRoute](https://geovation.github.io/match-my-route-introduction) (2017, used reward points) and [Cyclique](https://www.appgefahren.de/cyclique-fahrrad-community-mit-tinder-anleihen-listet-touren-in-der-umgebung-208357.html) (2017, swipe-style) didn't last | Human matching works; app-only matching and points didn't | Give each city a volunteer "matchmaker" role with good tools; self-serve requests as the light version |
| Repair help (UC30) | Bike kitchens and self-help workshops ([Utopia](https://utopia.de/ratgeber/mehr-als-reparaturwerkstatt-warum-fahrradfans-die-bike-kitchen-kennen-sollten_931345/)); [ADAC map of repair stations](https://www.adac.de/radservice-stationen); OpenStreetMap tags `amenity=bicycle_repair_station`, `shop=bicycle` ([OSM wiki](https://wiki.openstreetmap.org/wiki/DE:Bicycle/overview_amenities)) | Locations are already mapped; what's missing is a person to ask | Pull places from OSM, add peer help requests on top, send corrections back to OSM |
| Lend and borrow, cargo bikes (UC31, UC33) | [Freie Lastenräder](https://dein-lastenrad.de/wiki/Freie_Lastenr%C3%A4der/en): 184 initiatives, 667 cargo bikes, booked through Commons Booking | Commons Booking is a WordPress plugin, so PHP | Link out only, never host it; peer lending of small items stays ours |
| Hazards and safety data (UC13, UC19) | [SimRa](https://www.digital-future.berlin/en/research/projects/simra/) (TU Berlin): near-miss crowdsourcing in 25+ regions, pseudonymised per trip | Near-miss data needs sensors and a research partner | Link to SimRa for near-misses; keep our place notes to cafés, closures and repair spots |
| Export import and self-hosting (UC10, UC24–UC26) | [FitTrackee](https://samr1.github.io/FitTrackee/en/features.html) (Python, GPX and ZIP upload, user export ZIP, but exports can't be re-imported into another instance); [Dawarich](https://raw.githubusercontent.com/Freika/dawarich/master/README.md) (imports Google Timeline, Strava, GPX) | Import is solved; moving between instances isn't | Copy FitTrackee's upload limits; make our export re-importable |
| Bots that read along (UC35–UC37) | GPT-to-calendar Telegram recipes ([Botize](https://botize.com/en/formula/858/telegram-bot-that-extracts-events-from-user-messages-using-gpt-and-registers-them-in-google-calendar-with-confirmation-via-telegram), n8n templates) extract events and save them without asking | Extraction is easy; consent is what's missing | Ask-before-posting is our difference |
| Private verification (UC21) | [Couchsurfing](https://support.couchsurfing.org/hc/en-us/articles/50107222021275-Why-Couchsurfing-Now-Requires-Government-ID-For-Verification) (Aug 2026: government ID only, via Entrust/Onfido, ID images not stored, others see a badge only) | "Badge only" is accepted practice | Same badge, but the eID route means even we never see the name |
| Agents (UC23) | No cycling community with a public MCP server turned up in this search | — | Possibly first; low cost to try |

### What this changes in the plan

- Add an ADFC tour feed (link-out) and a WhatsApp event link field on rides to Phase 1.
- Add a city "matchmaker" role to UC27/UC28 and the groups model.
- Source repair stations, bike shops and rental from OpenStreetMap instead of building our own list.
- Point near-miss reporting to SimRa and keep UC13 small.
- Make the export format importable by another Fahrratte instance from the start.

## Feature overview by phase

Phase 1 is a usable ride board with Telegram and MCP; everything that depends on a third-party approval waits for Phase 2 or 3. UC numbers refer to the use cases above.

| Area | Phase 1: ride board | Phase 2: connected | Phase 3: network |
| --- | --- | --- | --- |
| Accounts | Passkey + magic link, handle, coarse home area, Telegram login (UC2, UC3) | Login from WhatsApp bot | Move account between instances (UC26) |
| Rides | Create, edit, cancel, RSVP, waitlist, recurring, iCal feed, pace bands, no-drop and beginner flags (UC4, UC6, UC9) | Reminders, weather note, opt-in live location during the ride (UC7) | Multi-group rides, ride series across cities |
| Company and help | Ask for company, repair help requests, first-ride buddy (UC27, UC30, UC32) | Commute buddy matching with a city matchmaker role, step-up ride series (UC28, UC29) | Lend and borrow (UC33) |
| Link-outs | Local "where to go next" directory (UC34), profile links (UC20), ADFC tour feed, WhatsApp event link on rides, repair and rental places from OpenStreetMap | Mobility guide with bike + train, cargo bikes, e-bikes (UC31) | Directory maintained by local groups |
| Routes | GPX/FIT/TCX upload, Komoot GPX import, map preview, elevation, GPX export (UC10, UC11) | Route library with tags, condition reports and bail-out points (UC12) | Open-licence route sharing between instances |
| Export imports | In-browser cleaner and CLI for single files (GPX, FIT, TCX); server accepts clean packages only | Cleaners for whole export ZIPs (Strava, Garmin, Google Takeout, Apple Health); agent skill + local MCP; own-container image | Attested enclave for people without a capable device; more formats on request |
| After the ride | Rider attaches own FIT/GPX, photos, thanks (UC8) | Pick from an imported export instead of uploading again | — |
| Groups | Groups with roles, group calendar, invite links (UC14) | Threaded discussions bridged to Telegram (UC15) | Federation with Mobilizon / Mastodon via ActivityPub |
| Chat channels | **First:** ride channels on Telegram: commands, ride cards, polls, inline RSVP, then read-along intent detection that asks before saving (UC5, UC35, UC36, UC38–UC40); help requests | Spotting new groups and news (UC37); WhatsApp 1:1 bot and Channel, rich share links (UC5) | Matrix bridge if asked for |
| Agents | MCP server, read-only: search rides, routes, help requests | MCP write tools: RSVP, ask for company, create ride from route (UC23) | Per-group agent policies |
| Place notes | — | Cafés, closures, repair spots (UC13); near-misses link to SimRa | Open data export for cities |
| Advocacy | — | Stadtradeln team page and km summary (UC17) | Opt-in research pool (UC19) |
| Identity | Proven links via `rel=me`, Mastodon, Bluesky (UC20) | Private verification, "verified" mark only (UC21) | EUDI wallet ("d-you") once live |
| Safety | Block, report, host-only lists, FLINTA-only rides (UC22) | Moderation queue, trusted hosts | Cross-instance block lists |
| Your data | Consent centre, export, delete, remove an import, deletion receipt (UC24, UC25) | Per-import "remove everything from this file" | Self-host package, import from export (UC26) |

Deliberately left out, in line with "no gamification": points, badges, streaks, leaderboards, segment KOMs, levels, "top contributor" rankings and any public comparison of members. A member's own history (UC18) shows plain facts only to that member.

## Ride channels: planning rides in the chat

Members plan rides where they already talk: in Telegram groups that each serve one interest, starting point or destination. A Fahrratte bot in each group turns commands, button taps, poll votes and plain sentences into rides and attendance, asks before it saves anything it only inferred, and keeps no copy of the chat. This is the first thing we build, before the rest of Phase 1. Designed 1 December 2026; nothing here is implemented yet.

### What a ride channel is

A ride channel is a Fahrratte record linked to one Telegram supergroup. Telegram calls its broadcast feeds "channels"; ours are ordinary groups, so people can talk.

| Kind | Example | What it anchors |
| --- | --- | --- |
| Interest | "Gravel Berlin", "Family rides", "After-work loops" | Tags, pace band |
| Starting point | "Pankow", "Ostkreuz", "Potsdam Hbf" | A district from the fixed list in `src/lib/vocab.ts`, optionally a public meeting spot |
| Destination | "Müggelsee", "Werder (Havel)", "Usedom" | A public place, optionally a route |

- **Joining.** Joining the Telegram group is joining the channel. The website lists public channels with their invite link (UC38). We know someone is in a channel only after they first act there (a tap, a command, a confirmed sentence), because bots can't list group members.
- **Rides live in channels.** Every ride a channel plans belongs to it (`rides.channel_id`). Rides created on the website can pick a channel and are then posted there (UC5).
- **Forum topics, optional.** If the group has topics turned on, the bot opens one topic per planned ride, so each ride's details and chatter stay together. Without topics, everything happens in the main chat and the ride card is pinned.
- **Groups (UC14).** A ride channel is the first, public form of a group. Private groups, invite-only membership and shared route libraries build on the same tables later.
- **Setting one up.** A member creates the channel on the website (or with `/newchannel` in a private chat with the bot), adds the bot to the Telegram group as admin, and sends `/link <code>` there. The bot posts a short notice that it is reading along, what it stores, and `/privacy`. Group admins can switch read-along off with `/quiet`; commands and buttons keep working.

### What members can do in the chat

Everything below works from the chat alone. The first time someone acts, the bot creates a pseudonymous Fahrratte account for their Telegram id with a random handle (the same path as Telegram login, UC2), after one tap on "Join Fahrratte as @kind-otter" with a link to the privacy policy.

| Want to | Explicit way (applies directly) | Plain way (bot proposes, a tap confirms) |
| --- | --- | --- |
| Float an idea | `/idea Müggelsee loop, Saturday morning?` | "Anyone up for the Müggelsee loop on Saturday?" |
| Plan a ride | `/ride Sat 10:00 Ostkreuz, 45 km, relaxed` | "Let's do Saturday 10:00 from Ostkreuz" |
| Settle the time | `/when Sat 9:00, Sat 10:00, Sun 10:00` opens a native poll | "10 would be better for me" (counts as a poll suggestion, not a vote) |
| Change time or meeting point | `/move 11:00`, `/meet Treptower Park S-Bahn` (host only) | "Let's meet at Treptower Park instead" |
| Add a waypoint or route | `/via Café Liebling`, `/route <komoot link>` | "We could stop at the bakery in Erkner" |
| Join, maybe, leave | Tap **I'm in / Maybe / Can't** on the ride card, react 👍 to it, or `/join`, `/maybe`, `/leave` | "Bin dabei", "Count me in", "Muss leider absagen" |
| Cancel the ride | `/cancel` (host only) | "Sorry all, it's off tomorrow" |
| See what's on | `/rides` lists the channel's upcoming rides and ideas | "What's planned this weekend?" (bot answers from the database, no proposal) |

The **ride card** is one bot message per ride: title, status (idea, planned, cancelled), time, meeting point, route link, waypoints, pace, and the handles of who is in and who is maybe. The bot edits it in place after every change, pins it, and links it to the ride page. A member can't add or remove someone else.

### Who can confirm what

| Change | Confirmed by |
| --- | --- |
| My own attendance | Me |
| A new idea | Its author; it shows as "idea" with no host yet |
| Turning an idea into a planned ride | Whoever taps "I'll host"; they become host |
| Time, meeting point, route, waypoints, cancel | The ride's host or a co-host; other members' taps count as "+1" and are shown to the host |
| A ride on the website (public or unlisted) | The host, as on the website today |

### Confirmation flow

```mermaid
sequenceDiagram
  participant M as Member
  participant G as Telegram group
  participant W as Webhook (fra1)
  participant I as Intent detection
  participant DB as Postgres
  M->>G: "Bin dabei am Samstag"
  G->>W: update (message)
  W->>W: prefilter: rule match, open ride in channel
  W->>I: message text + channel state (no history)
  I-->>W: {intent: join, ride: r_123, confidence: 0.92}
  W->>DB: pending proposal (structured only, expires in 48 h)
  W->>G: reply "Put you down for Sat 10:00 Müggelsee? [Yes] [No]"
  M->>G: taps Yes
  G->>W: callback_query (from = author)
  W->>DB: RSVP going, proposal deleted, approval logged
  W->>G: delete prompt, edit ride card
```

- **Prompts stay small.** One line, two or three buttons, a reply to the message it is about. After a decision or after 48 hours the bot deletes its prompt, so the chat isn't cluttered.
- **Taps by the wrong person** get a private toast ("Only the host can change the time; your +1 is noted"), not a chat message.
- **Members can skip the question** for their own attendance: `/settings` → "Apply my 'I'm in' without asking". Off by default.
- **Undo.** Every applied change shows an **Undo** button on the ride card for 10 minutes.
- **Agents use the same engine.** An MCP tool that changes a channel's ride creates the same proposal, which the host confirms in the chat or on the website.

### Intent detection

Explicit acts (commands, buttons, polls, reactions) need no intelligence and work from day one. Plain sentences go through three steps, so the language model sees only a small share of messages and only what it needs.

1. **Skip.** Bot messages, service messages, media without a caption and messages in channels with read-along off are dropped at once.
2. **Prefilter, no model.** A rule set in German and English flags messages that mention a weekday, date or time (parsed with `chrono-node`, which has a German parser), attendance phrases ("bin dabei", "ich komme", "count me in", "absagen", "schaffe es nicht"), places from the channel's vocabulary, or a route link; and any reply to a ride card or a bot prompt. We expect 15 to 30 % of messages to pass; the pilot will tell.
3. **Extraction, small model.** The model gets the one message, the message it replies to (Telegram sends that along), and the channel's state (open rides with id, time, meeting point, waypoints; the author's current RSVPs). It returns JSON that our schema validates:

| Intent | Fields |
| --- | --- |
| `idea`, `plan_ride` | title, day and time or time options, meeting point, distance, pace, route link |
| `rsvp` | ride id, status (going, maybe, not going), "joining at" waypoint |
| `change_time`, `change_meeting_point`, `add_waypoint`, `set_route` | ride id, new value |
| `cancel_ride` | ride id |
| `question` | what is asked (answered from the database, nothing saved) |
| `none` | — |

Each result carries a confidence. Below a threshold (start at 0.7, tune in the pilot) the bot stays silent. When a message names no ride and the channel has several open, the prompt asks which one with a button per ride. Times are resolved against Europe/Berlin and the message date in code, not by the model.

**No chat history is kept.** The bot doesn't store messages, not even for a few minutes, so context comes only from the replied-to message and the channel's structured state. If the pilot shows that is too little ("let's do 10 instead" with no reply), the fallback is an encrypted buffer of the last 20 messages per channel that expires after 30 minutes. That is a decision for you, after the pilot, and would need its own line in the privacy policy.

**Model and hosting.** The extractor sits behind a small interface (`extractIntent(input): Promise<Intent>`) with the provider set by environment variable, so self-hosters can point it at their own model. The candidates, checked 1 December 2026:

| Option | Where it runs | Price per million tokens (in / out) | Notes |
| --- | --- | --- | --- |
| Mistral Small 4 or Ministral 3 8B on La Plateforme, EU endpoint | Mistral, EU (EU company) | $0.15 / $0.60 and $0.15 / $0.15, +10 % for EU regional inference ([Mistral pricing](https://docs.mistral.ai/inference/pricing)) | Simplest GDPR story: EU company, EU processing, DPA. **Recommended start.** |
| Claude Haiku 5.5 via Amazon Bedrock or Google Vertex AI in an EU region | AWS Frankfurt or Google EU | Anthropic's list price is $0.10 / $0.50; Bedrock and Vertex set their own prices | Strong German understanding; EU processing only through a cloud provider (Anthropic's own API offers global or US routing, not EU). Check the model is offered in the EU region before choosing. |
| Open-weight model on an EU host (IONOS AI Model Hub, Scaleway) or self-hosted | Germany or France | Per token or per GPU hour | Best for self-hosting (principle 5); more work to keep quality up |

Cost is small either way. A busy channel with 150 messages a day, 25 % passing the prefilter and about 1,500 tokens per call comes to roughly €0.20 to €0.50 a month on the hosted options. A hard monthly budget per instance stops calls (commands keep working) if something loops.

We pick between the first two with a test set: about 300 German and English chat lines we write ourselves (never real chats), labelled with the expected intent, run in CI against whichever provider is configured. Requirements for any provider: EU processing, a signed DPA, no training on our data, no retention beyond abuse monitoring, and no prompt or response logging on our side (we log intent, confidence and latency only). We don't route chat text through Vercel AI Gateway, to keep the processor list short.

### Data model

New tables, each with an owner and a line in `src/lib/retention.ts`:

| Table | Holds | On leave |
| --- | --- | --- |
| `channels` | slug, title, kind, description, region, district or place, visibility, created by | Stays as a shared space; creator link becomes "former member" |
| `channel_links` | channel, platform (`telegram`), chat id, topic support, read-along on or off, linked by, linked at | Stays with the channel |
| `channel_members` | channel × member, role (member, host, moderator), settings such as "apply my RSVPs without asking" | Delete |
| `ride_waypoints` | ride, order, label, optional public coordinates or OSM id, suggested by | Delete with the ride; suggester link removed if they leave |
| `ride_time_options` | ride, start time, Telegram poll id; votes counted from poll answers | Delete with the ride |
| `proposals` | channel, ride, kind, structured payload (never message text), who may confirm, Telegram message ids, expiry | Deleted on decision or after 48 hours; not exported |
| `ride_changes` | ride, what changed, old and new value, proposed by, approved by, source (command, button, text, website, agent), time | Kept with the ride; personal links removed on leave |

Changes to existing tables: `rides` gains `channel_id`, `status` (`idea`, `planned`, `cancelled`; `cancelled_at` stays), nullable `starts_at` for ideas, and `telegram_card_message_id`; `rsvps` gains `not_going` and `source`. The Telegram id stays in the existing `account` table (provider `telegram`), so leaving deletes it as today. Telegram display names and usernames are never stored; the ride card shows Fahrratte handles.

### Components

| Component | Where | Notes |
| --- | --- | --- |
| Telegram webhook | `app/api/telegram/webhook/route.ts`, Vercel fra1 | grammY in webhook mode; checks `X-Telegram-Bot-Api-Secret-Token`; drops repeated `update_id`s; answers Telegram at once and does the work in `after()` |
| Bot setup script | `scripts/telegram-setup.ts` | Sets the webhook, `allowed_updates` (message, callback_query, message_reaction, poll_answer, my_chat_member, chat_member) and the command list in German and English |
| Command handlers | `src/lib/bot/commands/*` | Deterministic; call the same functions as the website and MCP (`src/lib/rides.ts`, new `src/lib/channels.ts`) |
| Ride card renderer | `src/lib/bot/card.ts` | One function from ride state to message text and buttons; tested with snapshots |
| Proposal engine | `src/lib/proposals.ts` | Create, authorise, apply, expire; used by the bot, the website and MCP |
| Intent pipeline | `src/lib/intent/{prefilter,extract,resolve}.ts` | Prefilter rules, provider interface, resolution of times and ride ids in code |
| Jobs | Vercel Cron | Expire proposals, post reminders the evening before (UC7), unpin past rides |
| Website | `/channels`, `/channels/[slug]`, ride page | Channel list and page with upcoming rides, ideas and attendance; host confirms pending proposals there too |
| MCP | `app/api/mcp/route.ts` | `list_channels`, `channel_rides`, `propose_ride_change`, RSVP with channel context |

Telegram facts this relies on: a bot sees every group message when it is an admin or when privacy mode is off (we ask for admin, which is also needed to pin and to open topics); reactions reach a bot only when it is an admin; poll answers reach the bot that sent a non-anonymous poll; a bot can message a person privately only after that person has started it; Telegram limits a bot to about 20 messages a minute per group, which the ride card's in-place edits keep us well under.

### Steps

Each step ships something usable; the GitHub milestone *Ride channels on Telegram* (epic #68) holds one issue per step, in this order.

1. **Bot foundation (#61).** Webhook, setup script, `/start` and `/help`, account creation from Telegram with one consent tap, error logging without message text.
2. **Channels (#62).** Tables, website pages, `/link` and `/quiet`, the in-group notice, export and delete coverage.
3. **Rides in channels by command (#63).** Ride status and ideas, ride card, `/idea`, `/ride`, `/rides`, buttons and 👍 reactions for attendance, `/when` polls, waypoints, host-only changes and cancel, forum topics, website rides posted to their channel (UC5). Pilot in two or three Berlin channels with no language model at all.
4. **Proposal engine (#64).** Pending proposals, who may confirm, expiry, undo, the "apply without asking" setting, host confirmation on the website, MCP tools on the same engine.
5. **Intent detection (#65).** Prefilter, provider interface, test set, picking the provider, read-along per channel, budget cap; join, plan and attendance intents first (UC35, UC40).
6. **Keep it current (#66).** Time, meeting point, waypoint and cancel intents (UC36), reminders the evening before and a short "who's coming" post (part of UC7).
7. **Privacy and launch (#67).** Privacy policy section for chat bots, DPA with the model provider, DPIA note for read-along, `/privacy` and `/forgetme` in the chat, then open channels to everyone.

## Integrations: exports in, links out

Fahrratte ingests members' own data exports and links out to everything else; live connections are kept only for the chat channels and the MCP server, which we control. This also avoids most third-party API terms: Strava's display rules cover data fetched through its API, not files a member downloads and uploads themselves (our reading, to confirm). Checked 1 December 2026.

### What members can bring in

Every platform must give members their data (GDPR Art. 20). Raw exports never reach Fahrratte: members clean them on their own device or in a sandbox we can't see into, and upload only a **clean import** package. The server accepts nothing else.

| Cleaner | Runs where | For whom | Phase |
| --- | --- | --- | --- |
| In-browser cleaner | A page that parses the export locally (JS/WASM, no upload); only the clean package is sent | Beginners: drag a ZIP in, tick what to keep | 1 |
| CLI tool | `npx fahrratte-clean` or a single binary built from the same TypeScript code, open source | Tinkerers, batch use, self-hosters | 1 |
| Agent skill + local MCP server | Runs on the member's machine (stdio MCP); their agent cleans the export and sends the package through our remote MCP | Agent users (UC23) | 2 |
| Isolated container | The member's own sandbox (a Docker image they run), or later a confidential-computing enclave whose attestation proves we can't read it | People without a capable device | 2 (own container), 3 (enclave) |

All four use one open-source cleaning library, so they behave the same. The clean import package is a documented format: a manifest (cleaner version, source, counts), GPX/GeoJSON tracks with privacy zones already cut and timestamps optionally coarsened, and only allow-listed fields. The server checks the schema, rejects anything that isn't on the allow-list, and never sees followers, comments, health data or other people's names. It can't prove which tool did the cleaning, but schema validation guarantees what can come in.

| Source | Export the member can get | What the cleaner keeps | What it drops locally |
| --- | --- | --- | --- |
| Strava | "Download your account" ZIP: original activity files (FIT/GPX/TCX), routes as GPX, CSV summaries | Chosen activities' tracks, own routes | Followers, comments, kudos, other athletes' data |
| Komoot | GPX download per tour or route; full GDPR data request | GPS track of the tours the member picks | Highlights, photos, social data |
| Garmin Connect | Per-activity FIT/GPX, or the account data export | FIT tracks | Health metrics (Phase 3, explicit opt-in only) |
| Fitbit / Pixel Watch | Google Takeout | Exercise tracks | Sleep, heart rate, other health data |
| Apple Health | "Export all health data" ZIP with workout routes as GPX | Workout route GPX | Everything else |
| Wahoo, Polar, Coros, Suunto, bike computers | Per-activity FIT/GPX | Track | — |
| Stadtradeln | Nothing to import: no public API, entry via its app or website ([Stadtradeln](https://www.stadtradeln.de/en/app)) | — | We produce a "kilometres since date X" summary to copy over |

Export layouts above are from the platforms' current settings pages as I know them, not checked file by file; each cleaner starts with a real sample export. Exports often contain other people's data (comments, followers, group members), so cleaners use an allow-list of fields and throw the rest away before anything leaves the device.

### Where we link out instead

| Need | We link to | Why not build it |
| --- | --- | --- |
| Planning a route in depth | Komoot, BRouter-web, cycle.travel | They do it well; we only need the GPX |
| Training and performance | Strava, the member's watch app | Not our audience's goal, and it invites scores |
| Repairs | Repair cafés, local bike shops, self-service repair stations (from OpenStreetMap), good video guides | Local knowledge plus a link beats a repair database |
| Bike + train | The rail operator's journey planner and bike reservation | Timetables and tickets aren't ours |
| Borrowing a cargo bike or e-bike | Free cargo-bike libraries, bike sharing, local rental | Existing networks already run this |
| Courses, insurance, advocacy | ADFC and local groups, Critical Mass | Partners, not competitors |
| Stadtradeln | stadtradeln.de team pages | The campaign owns the counting |
| A member's other profiles | Their Strava, Komoot, Instagram, Mastodon, Bluesky pages (UC20) | Profiles are links, not copies |

### Live connections we keep

| Connection | Use | Constraint |
| --- | --- | --- |
| Telegram Bot API | Bot in real groups, inline RSVP, help requests, Mini App | Free; members see each other's Telegram handles inside a group |
| WhatsApp Business Platform | 1:1 bot for RSVPs and reminders, a Channel per city, rich share links for existing groups | [Groups API](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups.md) max 8 participants; [per-message pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing); general-purpose AI bots banned since 15 Jan 2026 ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform)) |
| MCP server | Agents search rides, ask for company, RSVP, with revocable scopes | Never exposes other members' private data |
| `rel=me`, Mastodon, Bluesky | Prove profile links | — |

Automatic sync with fitness platforms is out of scope unless members ask for it. If they do, the old constraints still apply: Strava API data may only be shown to its owner ([Strava API Agreement](https://www.strava.com/legal/api), effective 1 June 2026), Komoot has no public API, and Garmin paused new developer access for months in 2026 ([the5krunner](https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/)).

The result: no OAuth tokens for fitness platforms in Phases 1 and 2, no rate limits, no partner approvals, and leaving means deleting rows we already tag by import.

Two consequences shape the product. A ride page shows only tracks riders uploaded themselves. WhatsApp groups are reached through share links that unfurl nicely and open the RSVP, not by a bot sitting in the group.

## Tech survey: starters and community platforms

No off-the-shelf community platform fits Vercel, PostgreSQL, TypeScript and the opt-out data model at the same time, so the recommendation is a Next.js starter with Payload CMS on top, plus borrowed ideas (and later federation) from Mobilizon. Platforms below were screened for PHP in the app, its dependencies and its required side services.

### Complete community platforms

| Platform | Stack | Licence | Fits Vercel + Postgres? | Fit for Fahrratte | Verdict |
| --- | --- | --- | --- | --- | --- |
| [Mobilizon](https://mobilizon.org/about/) | Elixir/Phoenix, PostgreSQL + PostGIS, ActivityPub | AGPL-3.0 | No: long-running server | Events, groups, RSVPs, federated; closest to "social rides"; NLnet-funded work in 2025 ([NLnet](https://nlnet.nl/project/Empowering-Mobilizon/)) | Don't build on (not TS, not serverless); federate with it in Phase 3 |
| Discourse | Ruby on Rails, Ember, Postgres + Redis | GPL-2.0 | No: needs servers, Redis, Sidekiq | Excellent forum, chat plugin, SSO; no PHP, but heavy and not TS | Only if forum-first; we'd still need rides elsewhere |
| NodeBB | Node.js, Redis/Mongo/Postgres, ActivityPub | GPL-3.0 | No: socket server | Solid forum, plugin system | Same as Discourse, in JS |
| Misskey / Sharkey | TypeScript, Postgres + Redis, ActivityPub | AGPL-3.0 | No | Microblogging, not rides | No |
| Lemmy | Rust, Postgres | AGPL-3.0 | No | Link aggregator | No |
| Zulip | Python/Django, Postgres | Apache-2.0 | No | Great threaded chat | Optional later, not core |
| [FitTrackee](https://github.com/SamR1/FitTrackee) | Python/Flask, Postgres | AGPL-3.0 | No | Self-hosted GPX workout tracker; useful parsing ideas | Reference only |
| Flarum, phpBB, Hi.Events, Nextcloud, WordPress/BuddyPress | PHP | — | — | — | Excluded: PHP |

### Starters and building blocks (TypeScript, Vercel-native)

| Building block | What it gives us | Licence / status | Verdict |
| --- | --- | --- | --- |
| Next.js (App Router) on Vercel | Web app, server actions, route handlers for bots/webhooks, edge caching | MIT | Base |
| [Payload CMS 3](https://vercel.com/templates/next.js/payload-website-starter) | Lives inside the Next.js app; Postgres adapter (Drizzle under the hood); admin UI, access control per field, versions, hooks, uploads; official Vercel template. Joined Figma in 2025 and says it stays open source ([Figma](https://www.figma.com/blog/payload-joins-figma/)) | MIT | **Recommended** content and admin layer for rides, routes, groups, moderation |
| [Better Auth](https://better-auth.com/blog/better-auth-joins-vercel) | Passkeys, magic links, OAuth, organisations, sessions in our own DB; Auth.js merged into it; joined Vercel July 2026 | MIT | **Recommended** auth |
| Drizzle ORM | Typed SQL, migrations, PostGIS via custom types | Apache-2.0 | Recommended (also what Payload uses) |
| Neon or Supabase Postgres | Serverless Postgres with PostGIS, branching; EU regions (Frankfurt) | Managed; both self-hostable Postgres underneath | Neon via Vercel Marketplace; Supabase if we want its storage/realtime |
| grammY | Telegram bot framework, works in a Vercel function via webhooks | MIT | Telegram bridge |
| `mcp-handler` / MCP TypeScript SDK | MCP server as a Next.js route with OAuth | MIT | Agent interface |
| [Fedify](https://unpkg.com/@fedify/fedify@2.3.1/README.md) | ActivityPub in TypeScript, `@fedify/next` adapter | MIT | Phase 3 federation |
| MapLibre GL + OpenFreeMap / self-hosted PMTiles | Maps without Google; vector tiles from a file on blob storage | BSD / ODbL data | Maps |
| `@tmcw/togeojson`, `fit-file-parser` | GPX/TCX/FIT to GeoJSON | BSD / MIT | Route and track import |
| Inngest or Vercel Queues + Cron | Background jobs: imports, exports, deletion sweeps | Managed, open-source SDKs | Jobs |
| create-t3-app, Next.js SaaS Starter | Opinionated Next + auth + ORM skeletons | MIT | Fine, but Payload's template already covers this |

### Why not "just Mobilizon" or "just Discourse"

Both would give us events or forums on day one, but neither runs on Vercel, neither is TypeScript, and neither has a per-source consent ledger or connector model. Bending either into the plug-in/opt-out model is more work than building the ride core on Payload, which gives us the admin, access control and Postgres schema for free.

## Data model: plug in, plug out

Every stored row knows who owns it, which consent let it in, and what happens to it when that consent ends; deleting a member is then one deterministic sweep, not a hunt.

### Three rules in the schema

1. **Owner on every row.** Each table that holds personal data has `owner_id` (the member) and `source` (`manual`, `upload`, `strava`, `garmin`, `telegram`, …). No personal data without an owner.
2. **Consent ledger, not booleans.** A `consents` table records member, purpose, source, granted\_at, revoked\_at and the text version shown. Rows point at the consent that allowed them (`consent_id`). Revoking a consent marks its rows for the chosen action.
3. **Retention class per table.** Each table declares what happens on leave: `delete` (tracks, tokens, health data), `anonymise` (a forum post becomes "former member" if the member chose to keep it), or `keep` (only for non-personal data such as a route the member explicitly released under an open licence).

### Core tables

| Table | Holds | Personal? | On leave |
| --- | --- | --- | --- |
| `members` | handle, avatar, coarse home area, languages, pace | Yes | delete |
| `identity_private` | encrypted real name or contact, only if the member adds it; verification result | Yes, sensitive | delete; verification kept only as a salted uniqueness hash for 12 months to stop ban evasion (to be confirmed) |
| `connectors` | one row per import (file name, source, date, what was taken); OAuth tokens only for Telegram/WhatsApp links | Yes | delete, with every row it created |
| `consents` | purpose × source grants and revocations | Yes | keep 3 years as proof of consent, then delete (Art. 7(1) GDPR) |
| `rides`, `ride_occurrences` | host, route, meeting point, time, pace, visibility | Host's | delete or hand over to a co-host |
| `rsvps` | member × ride, status | Yes | delete |
| `routes` | geometry (PostGIS), tags, licence | Owner's | delete, unless released as CC0/ODbL |
| `tracks` | recorded activity geometry + metrics, source, privacy zones | Yes | delete |
| `posts`, `comments` | group discussions | Yes | delete or anonymise, member's choice |
| `profile_links` | proven external profiles | Yes | delete |
| `exports`, `deletion_receipts` | job state, signed receipt hash | Yes | receipt kept by the member; we keep only its hash |

### What "stop" and "leave" do

- **Hide an import:** its data stays but only you see it.
- **Remove an import:** delete every row created by that import, matched by its `source`, write a receipt. There are no provider tokens to revoke.
- **Export:** a background job builds a ZIP with `profile.json`, `rides.json`, `rsvps.json`, `posts.json`, `routes/*.gpx`, `tracks/*.fit|gpx`, `media/*`, plus a manifest. The format is documented so another Fahrratte instance can import it (UC26).
- **Leave:** export offered first, then all `delete` rows go, `anonymise` rows lose the owner link, OAuth tokens are revoked, backups age out within 30 days, and the member gets a signed deletion receipt by email or download.

### Privacy by default

Tracks start private, and the cleaner cuts privacy zones (first and last 500 m, editable) before upload. Home area is a postcode-level cell, never coordinates. Live location exists only during a ride the member joined, and is wiped when the ride ends. Analytics are cookieless and self-hosted (e.g. Umami, TypeScript) or none at all.

## Private identity verification

Verification proves "real, unique adult" and stores only a yes plus an unlinkable uniqueness token; no name ever reaches the database. Four levels, each optional and each shown only as a small mark, never as a score.

| Level | How | What we store | What others see | When |
| --- | --- | --- | --- | --- |
| Linked | Proven profile links (OAuth, `rel=me`, Bluesky DNS/handle) | Link URL, proof date | The links the member chooses to show | Phase 1 |
| Vouched | Two verified members who rode with you confirm you after a shared ride | Who vouched, which ride (visible only to you) | "Vouched" | Phase 2 |
| Verified | German Online-Ausweis via an eID service with a § 21 PAuswG authorisation, requesting only the age check and the service- and card-specific identifier ([Didit guide](https://didit.me/de/blog/german-eid-online-ausweis-integration)); or a commercial ID check configured to return only "over 18" + a document hash | `verified_at`, method, salted hash of the identifier | "Verified" | Phase 2 |
| Wallet | Germany's EUDI wallet "d-you", launching 2 Jan 2027 with age checks and selective disclosure ([ID Tech](https://idtechwire.com/germany-names-eudi-wallet-d-you-and-sets-january-2027-launch/)) | Same as Verified | "Verified" | Phase 3 |

The identifier hash is what stops one person running ten accounts: a second account presenting the same ID produces the same hash and is refused, yet the hash can't be turned back into a name. Hosts can restrict a ride to verified or vouched members. Commercial ID-check vendors (Veriff, IDnow, Didit) see the document, so they need a data-processing agreement and a configuration that returns no name to us; the eID route avoids that because the name is simply not requested.

Open question: the eID authorisation needs a stated purpose and takes review time; "preventing duplicate accounts and protecting group rides" is our proposed purpose.

## GDPR checklist

A German .de site run for members in Germany falls fully under GDPR and German law (TDDDG for cookies, DDG for the Impressum); the data model above already covers most rights, and these items close the rest. This is a planning list, not legal advice.

- [ ] Decide the operator: private person, e.V. (club) or UG. It sets who the controller is and whose name goes in the Impressum.
- [ ] Impressum (§ 5 DDG) and privacy policy in German and English.
- [ ] Host personal data in the EU: Vercel functions pinned to `fra1`, Postgres in Frankfurt, blob storage in the EU; sign Vercel's and the DB provider's DPA; list the EU–US Data Privacy Framework status of each US vendor.
- [ ] Record of processing activities (Art. 30) with a row per purpose × source, generated from the consent ledger's purpose list.
- [ ] Legal bases: contract for account, rides and RSVPs; consent for every connector, live location, research pool and verification.
- [ ] Health data: heart rate and similar wearable data are special-category data (Art. 9). Import only with explicit consent, store separately, and leave it out of Phase 1.
- [ ] DPIA before Phase 2, because of location tracks, wearables and ID checks.
- [ ] No consent banner needed if we set only strictly necessary cookies and use cookieless analytics.
- [ ] Rights tooling: access and portability (export), erasure (leave), rectification (edit), objection (pause connector), all self-service, 30-day backup expiry stated.
- [ ] Processor list: Vercel, DB host, email sender, Telegram and Meta for their channels, ID-check vendor. Telegram and WhatsApp are separate controllers for what happens inside their apps; say so in the policy.
- [ ] Chat bots: privacy policy section for ride channels (what the bot reads, that it stores only confirmed rides and RSVPs, the model provider as processor), DPA with the model provider, and a short DPIA note for read-along before it is switched on outside the pilot.
- [ ] Minors: set 16 as the minimum age (Germany's Art. 8 threshold) unless a parent consents.

## Recommended stack and next steps

Build Fahrratte as one Next.js app on Vercel with Payload CMS, Better Auth and Postgres + PostGIS in Frankfurt; the Telegram bot, WhatsApp webhooks and MCP server are route handlers in the same app, so there is one codebase to self-host.

*(Architecture diagram: see the living plan doc. In short: website, chat bots and AI agents all talk to one Next.js app on Vercel fra1, backed by one Postgres database.)*

Chats keep their own conversation; what a bot or agent publishes after asking lands in the same rides, groups and consents the website uses.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js on Vercel, functions pinned to `fra1` | Vercel-native, one deploy for web, bots and MCP |
| Content and admin | Payload CMS 3 with the Postgres adapter | Typed collections, field-level access control, admin UI, hooks for consent checks |
| Auth | Better Auth (passkeys, magic link, Telegram login via custom provider) | Sessions in our own DB, MIT, portable |
| Database | Neon Postgres + PostGIS, EU region; Drizzle migrations | Relational, geospatial queries for "rides near me", easy to self-host as plain Postgres |
| Files | Vercel Blob or S3-compatible EU storage | GPX/FIT, photos, export ZIPs |
| Jobs | Inngest or Vercel Queues + Cron | Imports, exports, deletion sweeps, reminders |
| Maps | MapLibre GL + OpenFreeMap or PMTiles | No Google, no tracking |
| Chat | grammY (Telegram), WhatsApp Cloud API direct | Free Telegram; WhatsApp only where its terms fit |
| Agents | MCP TypeScript SDK via `mcp-handler`, OAuth scopes per tool | Revocable, auditable agent access |
| Self-host | Docker Compose: Next.js + Postgres/PostGIS + MinIO | Same repo runs without Vercel |

### Roadmap

0. **Now, ride channels on Telegram (milestone *Ride channels on Telegram*, epic #68):** the bot, channels, scheduling by commands and buttons, the confirmation engine, then intent detection, piloted in two or three Berlin channels. Steps are in *Ride channels: planning rides in the chat*.
1. **Phase 1, ride board for Berlin (about 6–8 weeks for one developer, a guess):** accounts, rides with beginner flags, asking for company and repair help, GPX/FIT/Komoot-file routes, groups, link-out directory, Telegram bot, read-only MCP, consent centre, export and delete.
2. **Phase 2, connected, extending to Brandenburg:** export-ZIP importers (Strava, Garmin, Google Takeout, Apple Health), commute buddies, step-up series, mobility guide, WhatsApp 1:1 bot and Channel, discussions bridged to Telegram, place notes, Stadtradeln helper, private verification, MCP write tools.
3. **Phase 3, network, extending to Mecklenburg-Vorpommern:** lend and borrow, ActivityPub federation (Mobilizon, Mastodon), self-host package and instance-to-instance moves, EUDI wallet, research pool; live fitness-platform sync only if members ask.

### Open questions for you

- Who operates fahrratte.de: you personally, an e.V., or a company? It decides the Impressum and controller.
- Decided: launch region is Berlin first, then Brandenburg, then Mecklenburg-Vorpommern (eastern Baltic coast). Still open: which local partners to approach first (ADFC Berlin, bike kitchens, cargo-bike libraries)?
- Telegram-first is free and fits groups; is that acceptable while WhatsApp stays links-plus-1:1-bot?
- Should routes members share default to an open licence (CC0 or ODbL) so they can stay after the author leaves, or always leave with the author?

**Next step, waiting on you:** with your go-ahead I'll create a private GitHub repo from the Payload Vercel template and scaffold the Phase 1 schema (members, consents, connectors, rides, RSVPs, routes). Nothing is created until you say so.

## Sources

- [Strava API Agreement](https://www.strava.com/legal/api), effective 1 June 2026
- [Strava: How data appears on 3rd-party apps](https://support.strava.com/hc/en-us/articles/31798729397773-API-Agreement-Update-How-Data-Appears-on-3rd-Party-Apps)
- [komoot API for partners](https://support.komoot.com/hc/en-us/articles/10805168381210-komoot-API-for-partners) (page could not be opened from here; listed from search)
- [Bending Spoons acquires komoot](https://www.businesswire.com/news/home/20250320568940/en)
- [WhatsApp Groups API](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups.md)
- [WhatsApp Business Platform pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [TechCrunch: WhatsApp bars general-purpose chatbots](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform)
- [STADTRADELN app](https://www.stadtradeln.de/en/app)
- [the5krunner: Garmin developer access paused](https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/)
- [the5krunner: Garmin personal API and tiers](https://the5krunner.com/2026/10/22/garmin-personal-api/)
- [Google Health API](https://developers.google.com/health/about)
- [Better Auth joins Vercel](https://better-auth.com/blog/better-auth-joins-vercel)
- [Payload joins Figma](https://www.figma.com/blog/payload-joins-figma/)
- [Fedify README](https://unpkg.com/@fedify/fedify@2.3.1/README.md)
- [Mobilizon at FOSDEM 2026](https://fosdem.org/2026/schedule/event/mobilizon-fediverse-events)
- [Germany's EUDI wallet "d-you"](https://idtechwire.com/germany-names-eudi-wallet-d-you-and-sets-january-2027-launch/)
- [Didit: German eID integration](https://didit.me/de/blog/german-eid-online-ausweis-integration)
