
# Study the Bible for yourself

As simple to begin as opening your Bible.

[Download for Windows](https://github.com/bradyg7/wordbench-releases/releases/latest/download/Bible-Workbench-setup.exe)

- **Bible** Read it.
- **Strong’s Concordance** Find every place a word is used.
- **Dictionary** See what a word means.
- **Interlinear** The Hebrew and Greek, word by word.
- **Notebook** Keep what you find.

### The whole table, in one place

Your Bible, concordance, dictionary, interlinear and notebook.

{{verse}}

{{verse: when thou sittest in thine house}}

{{verse: when thou walkest by the way}}

{{verse: when thou liest down}}

{{verse: when thou risest up}}

{{mission}}

[Read our purpose](#our-purpose)

### Remember something from last week? Search for it.

### Scripture central. No conclusions.

[Download for Windows](https://github.com/bradyg7/wordbench-releases/releases/latest/download/Bible-Workbench-setup.exe)

## Our Purpose

# Why Wordbench?

{{mission}}

## Why I started Wordbench

Some mornings I wake up with my mind already racing. On those mornings I open my Bible and just read. It steadies me.

I think part of what I love so much about opening my Bible is knowing whose words I’m reading. I have the opportunity to get to know the God who formed me through His own words. More than anything, I want to know Jesus, to hear what He has to say to me and to live it out as His Holy Ghost leads me.

And the more I come to know Him, the more I want to know Him. I can read through the Gospels time and time again and then one morning stop at a word I’ve read right over every other time. Why did He use that word? Who was He speaking to? What was He saying to them? And where have I read that before?

Sometimes I’ll spend the next two hours searching that out. To me, the beauty of it is that the more deeply I search the Scriptures, the more I get to know Jesus, the Word made flesh. And if I’m going to live by His Word and teach it to somebody else, I want to understand what He said.

When I was a new convert, I’d write whatever came to mind in the margin of my Bible. Putting a thought on paper gave me a chance to see whether it held up against Scripture. Eventually I ran out of room. Even when I could remember what I’d written, I couldn’t always remember where I’d written it.

As a computer science student, I wanted to put what I was learning to work for the church and in my own study of the Word of God. I wanted everything in one place so I could follow a thought wherever it took me and, years later, trace what I’d written back to the verse where I started.

That’s where Wordbench began.

The Word of God is already perfect. There’s nothing I can do to improve it. What I can do is take away some of the things that get in the way of studying it.

When I want to read my Bible, I just open it and start. Some mornings I want to read, and read, and read some more. Other mornings I want to stop at that one word. I want it to be just as simple to begin searching it out as it was to begin reading. That desire shaped one of Wordbench’s founding principles.

> The depth of Wordbench should be available whenever desired and invisible whenever unnecessary.

That freedom should belong to someone opening a Bible for the first time, too. No one should have to buy a library full of books, or even a copy of Strong’s Concordance, and figure out how to organize it all before they can begin.

That’s why I intend for Wordbench to be entirely free to download and use. I want the time and effort someone is willing to give to studying the Word of God to be spent studying it. Whether you read or listen, whether you’ve been studying for fifty years or fifty minutes, I want you to be able to open it and start.

I still want to do the searching myself. I want to use Wordbench to compare passages, put my understanding into words and bring it back to Scripture to see whether it holds true. I don’t want an app, an AI or a commentary drawing those conclusions for me.

Over a lifetime, I hope to have written more than I could ever remember on my own. I want to go back and see what I was studying, what questions I was asking and how my understanding has changed. I want that work to stay private, safe through every update and mine to keep, even if I stop using Wordbench.

But even a lifetime of writing can only tell me so much.

**Even if Wordbench could tell me how much I’ve written, it couldn’t tell me how much I’ve grown.**

What matters to me is whether what I’ve learned is evident in the life I live and whether I can share it with someone else.

As a college student leading a campus ministry, I’m often on both sides of a Bible study. A question I wrote in the margin may become the very thing I sit down to study with someone else. I want to gather those passages and organize my thoughts in a way that person can follow.

As I prepare, I’m thinking about the person who’ll be sitting across from me. How can I explain what I’ve learned in a way that reaches them? That’s where I want to learn from the way Jesus taught. I’d love to see someone leave wanting to open the Word of God for themselves and, in time, sit down and study it with somebody else.

Ultimately, I want more people to experience the joy of searching the Scriptures. I want them to look forward to opening their Bible in the morning. I want them to have the freedom to spend hours searching out a single word, or to sit down at the end of a long day and simply read.

More than anything, I want them to know Jesus for themselves, to love His Word and to live it.

My hope is that as we do, we’ll always be ready to give a reason for the hope that’s in us.

Brady Gilder, Founder

## Download

# Download Wordbench for Windows

You’ll see **Bible Workbench {{version}}** on the release page. That’s the name on the current release of Wordbench.

[Download for Windows](https://github.com/bradyg7/wordbench-releases/releases/latest/download/Bible-Workbench-setup.exe)

- Minimum requirement — Windows {{minimum}} on a 64-bit Intel or AMD computer
- About {{size}} MB to download
- Look for **Bible-Workbench-setup.exe** in your downloads.

[Read what changed in version {{version}}](https://github.com/bradyg7/wordbench-releases/releases/tag/v{{version}})

## Development

# Building Wordbench

When someone entrusts years of their Bible study to Wordbench, I have a responsibility to take care of what they’ve written. That responsibility shapes how I build the application, how I test it and how I decide when an update is ready.

### A new home for Wordbench

December 15, 2026 · Website update

If you’ve ever followed a download link and wondered whether you were getting the version you just read about, you’ll understand one of the things I wanted to get right on the new Wordbench website.

When I release a new version of Wordbench, the website now checks the Windows installer and uses the release information to update the version number, download size and link to the release notes. I can review those changes together before they go live. If something goes wrong, I’ve kept the previous site and can check that it still points you to the right download before restoring it.

---

You can also read why I started Wordbench, find a way to reach me and download the app even if your browser has JavaScript turned off.

I wanted a place to explain some of the decisions behind Wordbench, too. That’s what this journal is for. When I add an entry like this one, the website gets its own checks without having to run every test for the app.

### Why a failed save can protect your work

December 9, 2026 · Released in Bible Workbench 0.3.2

Suppose you open your Bible and find that none of your highlights are showing. Does that mean you’ve never highlighted a verse, or did Wordbench have trouble reading the file?

That distinction matters the moment you highlight another verse. If Wordbench treats a file it couldn’t read as an empty one, saving your new highlight could overwrite years of work.

---

The [release notes for 0.3.2](https://github.com/bradyg7/wordbench-releases/releases/tag/v0.3.2) describe what changed. When Wordbench can’t read that file, it stops the save and tells you. I’d much rather explain why a new highlight couldn’t be saved than have you lose the ones you already made.

[Browse release notes](https://bradyg7.github.io/wordbench-releases/releases/)

## Support

# How you can help

Some of the most useful things you can tell me about Wordbench are what you were trying to accomplish, what got in your way and what you expected to happen.

If you can, include your Wordbench version and the steps that led to the problem. Please leave out personal study material and private files.

Write to me at [wordbenchapp@outlook.com](mailto:wordbenchapp@outlook.com) to share your experience or arrange a conversation. Replies from this address may show my name.

### A word about giving

If you’d like to help fund the development of Wordbench, you’re welcome to email me at the address above. Giving is entirely optional.

### Share Wordbench

If you know someone who’s been looking for a way to study the Bible, you can share the [Wordbench home page](#home) with them.
