# Instagram Download Button

> **This is a fork.** All credit for the original script goes to its author, **ZhiYu ([@y252328](https://github.com/y252328))**:
> [original repository](https://github.com/y252328/Instagram_Download_Button) · [Greasy Fork](https://greasyfork.org/en/scripts/406535-instagram-download-button).
> This fork keeps it working with the current Instagram web app and adds a few features. It is distributed under the same MIT license.
>
> **Install the fork:** [instagram-dl.user.js](https://raw.githubusercontent.com/marco-jardim/Instagram_Download_Button/master/instagram-dl.user.js) (it updates from this repository, not from Greasy Fork). Tested with Violentmonkey on Chrome/Edge.
>
> ### Fork features (2.0.0)
> * Buttons on feed posts, post pages, carousels, reels (`/reels/` and `/reel/`), stories, highlights and profiles: open, download, **download all** (whole carousel, story or highlight) and **copy media link**.
> * **Stealth mode for stories** (on by default): watch stories and highlights in the normal viewer without marking them as seen. The script holds back the `PolarisStoriesV3SeenMutation` request the web app sends for each item; playback and navigation work as usual. Toggle it with the eye button in the story viewer or in the settings.
> * **Download stories without viewing them:** the profile button (or opening a story link directly) shows Instagram's "View story" prompt with an extra "Download all without viewing" button.
> * Settings panel (Violentmonkey menu or <kbd>Alt</kbd>+<kbd>O</kbd>): file name and date templates, caption saved as `.txt`, visible buttons, delay between downloads, debug log.
> * Downloads go through `GM_download`: no CORS issues, no page memory limit. Folders in the file name template (`%id%/...`) need Violentmonkey's download mode set to "browser API"; otherwise `/` becomes `_`.
> * Profile picture in HD when the user info API answers; it is often rate limited (HTTP 429), and then the 320 px version from the profile data is used.
> * Media ids are computed from the post shortcode, and the media Instagram already loaded is reused, so most clicks need no extra request; caches expire with the CDN links.
> * `MutationObserver` instead of a 500 ms timer, selectors based on accessible labels (Portuguese, English and Spanish UI), errors shown as toasts instead of failing silently.
> * Shortcuts: <kbd>Alt</kbd>+<kbd>K</kbd> download, <kbd>Alt</kbd>+<kbd>I</kbd> open, <kbd>Alt</kbd>+<kbd>L</kbd> / <kbd>Alt</kbd>+<kbd>J</kbd> next / previous, <kbd>Alt</kbd>+<kbd>O</kbd> settings.
>
> Stealth mode and the reel/story fallbacks need the script to run in the page context (Violentmonkey's default "auto" injection on Instagram). If Violentmonkey falls back to content mode, the eye button turns orange and views are sent normally.
>
> ### Changes in 1.18.0 (fork)
> * Use the same-origin `www.instagram.com/api/v1/media/{id}/info/` endpoint: `i.instagram.com` now answers HTTP 200 with `{"status":"fail"}`. Failed answers are no longer cached.
> * Recognize post URLs prefixed with the username (`/<username>/p/<code>/`), so the buttons show up on post pages again.
> * Highlights: only trust the embedded media id list when it lines up with the progress bars, read the media id of images from their `ig_cache_key`, and fall back to the player's progressive mp4 URL for videos.
> * Story images no longer have `decoding="sync"`: fall back to the largest image of the viewer.
> * File names use the username and upload time returned by the API.
> * Guard against a missing save button on post pages and a text-only poster name.
> * Fix the `space=2` argument in an error log, which throws under strict mode.

[Github](https://github.com/y252328/Instagram_Download_Button), [Greasy Fork](https://greasyfork.org/en/scripts/406535-instagram-download-button) ~~, [OpenUserJS](https://openuserjs.org/scripts/y252328/Instagram_Download_Button)~~

##  In the future, I will focus on fixing the bugs that happen in my environment if I have the free time
Thank you all like this script. Before the beginning of this year, I devoted significant effort to ensuring its compatibility with the most recent versions of the Instagram webpage. However, Instagram frequently modifies its front-end and distributes distinct versions of the web across various regions. It's challenging to reproduce the bug and debug it on my end. Additionally, I'm focusing on my full-time job. Therefore,  as the title suggests, I will focus on fixing  the bugs that I encounter if I have the free time.

## Introduction
This repository is a JavaScript for Greasemonkey/Tampermonkey. This script will add a download button and open button to your Instagram and you can download or open profile pictures, media in the posts, stories, and highlights by one click.

The newer versions code only do some simple tests on Chrome. So if you have any problem, please feel free to contact me in English or Chinese and attach the detail information such as your runtime environment, IG post url, etc.

> Note: This script only tests on Chrome ~~, Edge, and Firefox~~ with Tampermonkey on Windows 10 1903 64-bit.

## Caution
* Some user feedback that account be logged out when this script is enabled, please disable this script if you meet a similar issue.
* There is some feedback provided by users that Instagram will block your account for a few hours (maybe longer) if you download too much media in a short time. So please mind the download number.
* Doesn't support reels page (i.e., `https://www.instagram.com/reels/`)

## Issues
* Not work in independent post (https://www.instagram.com/p/XXX/)
* Not work in multiple highlights page (independent highlights page is okay) 
* Sometimes may not work on the main feed
* May be loged out when this script enabled
* May break the layout
* May not work on in private account post due to no share button 
* May not work with saved posts
* May get lower resolution media

## About the new url fetch method
Around May 2022, Instagram modified the web page so that some media could not be downloaded (especially Reels). From this script version 1.13, a new method of fetching media url has been added and is enabled by default (not yet applied to Story). This new method can obtain full resolution pictures (to be verified) and all media can be downloaded at present, but the disadvantage is that the speed of fetching URLs is slow (download speed has no effect) and may have some bugs. You can set `disableNewUrlFetchMethod` to **true** if you don't want to use the new method. Or you can set `prefetchAndAttachLink` to **true** in order to prefetch the URL info.

## Options
This script can be configured by modifying the following constant variables in the head of this script.
* `disableNewUrlFetchMethod` : boolean, disable new url fetch method which uses info API
* `prefetchAndAttachLink` : boolean, attach the link into the button elements if true
* `hoverToFetchAndAttachLink` : boolean, fetch and add link when hover the button
* `postFilenameTemplate` : string, naming rule for media downloading in the post
* `storyFilenameTemplate` : string, naming rule for media downloading in the story
* `replaceJpegWithJpg` : boolean, replace `.jpeg` with `.jpg` if true

## Naming Template
* `%id%` : the poster id
* `%datetime%` : the media upload time, see next section for the datatime format
* `%medianame%` : the original media file name
* `%postId%` : the post id
* `%mediaIndex%` : the media index in multiple-media posts
* ~~`%ext%` : the file extension of media~~

## Datetime Template
* `%y%` : year (4 digits)
* `%m%` : month (01-12)
* `%d%` : day (01-31)
* `%H%` : hour (00-23)
* `%M%` : min (00-59)
* `%S%` : sec (00-59)

## Shortcut Keys (May not work in newer versions)
* `Alt` + `i` : Open the media in the new tab
* `Alt` + `k` : Download the media
* `Alt` + `j` : Next media in the multiple media post
* `Alt` + `l` : Previous media in the multiple media post

> The shortcut keys do not work on the Instagram main page currently

## Contributors who aren't listed in the [GitHub contributors list](https://github.com/y252328/Instagram_Download_Button/graphs/contributors) (sort by contribution time)
* [孙年忠](https://greasyfork.org/users/829246-%E5%AD%99%E5%B9%B4%E5%BF%A0)
* [xxalexx](https://greasyfork.org/en/users/170052-xxalexx)

## Preview
<img src="img/profile.png" alt="drawing" width="436" height="134"/>
<br/>
<img src="img/post.png" alt="drawing" width="467" height="294"/>
<br/>
<img src="img/story&highlight.png" alt="drawing" width="216" height="376"/>

## License
[MIT](https://github.com/y252328/Instagram_Download_Button/blob/master/LICENSE)
