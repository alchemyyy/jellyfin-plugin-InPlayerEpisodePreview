<div align="right">
  <details>
    <summary >🌐 Language</summary>
    <div>
      <div align="center">
        <p>The following translations were automatically generated using AI. Please note that they may include inaccuracies or reference older versions of this readme.</p>
        <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=en">English</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=zh-CN">简体中文</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=zh-TW">繁體中文</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=ja">日本語</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=ko">한국어</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=hi">हिन्दी</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=th">ไทย</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=fr">Français</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=de">Deutsch</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=es">Español</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=it">Italiano</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=ru">Русский</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=pt">Português</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=nl">Nederlands</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=pl">Polski</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=ar">العربية</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=fa">فارسی</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=tr">Türkçe</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=vi">Tiếng Việt</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=id">Bahasa Indonesia</a>
        | <a href="https://openaitx.github.io/view.html?user=Namo2&project=InPlayerEpisodePreview&lang=as">অসমীয়া</
      </div>
    </div>
  </details>
</div>

In Player Episode Preview
====================
## 📄 About
This plugin adds an episode list to the video player, which allows you to preview every episode of the TV show without having to leave the player.

This modification has support for the following clients:
* [Jellyfin Web Client](https://github.com/jellyfin/jellyfin-web)
* [Jellyfin Media Player](https://github.com/jellyfin/jellyfin-media-player) (JMP) Desktop Client

## ✨ Features
* List all episodes of a season
* Switch between seasons
* Shows episode title, description, thumbnail and playback progress
* Shows episode details like community ranking
* Mark episodes as played or favourite
* Start a new episode
* Should work with custom themes

## Changes in this fork

This fork of [Namo2/InPlayerEpisodePreview](https://github.com/Namo2/InPlayerEpisodePreview), version 2.5.1, changes how
the plugin reaches the page, how its popup looks and behaves, and how fast it opens.

- The server adds the plugin's script tag to Jellyfin Web's `index.html` as it serves it, at `/web/` and
  `/web/index.html`. The plugin no longer writes `index.html` on disk or uses File Transformation, so it works where
  the web client's files are read-only, such as the Debian package. A tag an earlier version wrote into `index.html` is
  dropped, so the page loads the script once.
- The popup opens as a drop-down above the player's timeline, a fixed 4.375rem (about 65px) in from the window's right
  edge, down to 8px on a window too narrow for that, with no dimmed backdrop. It opens in 30ms, a fade from 60% opacity
  with a slide up over the last 0.05rem, and closes at once.
- A press outside the popup closes it. A press on another of the player's buttons, or on a link or field, then does
  what it would, so the subtitles menu opens straight from the open popup; a press on the popup's own button, or
  anywhere else, such as on the video, only closes it. Escape closes it too.
- While the popup is open, the player treats it as one of its dialogs: its controls stay up as the mouse moves, and the
  wheel scrolls the popup's lists without changing the volume.
- An episode picked in the popup plays in the same tab. The plugin used to ask the server to play it, and the server
  sends that command to only one tab of the browser, the one that last talked to it, which could be another tab.
  Jellyfin Web 12 now plays the episode itself; older web clients still go through the server.
- The episode list is 28.8% of the window wide, but no narrower than 38rem unless the window is, and 60% of the window
  high, whether it lists episodes or seasons.
- On a window wide enough for the list and an 11rem sidebar beside it, a show's seasons sit in that sidebar, the open
  season highlighted, and the header names the show; a click on a season shows its episodes. On a narrower window the
  popup keeps one list: the season title in its header opens the list of seasons, whose header names the show and
  whose back arrow closes the popup. The plugin's API returns the show's name with each episode for this.
- An expanded episode has a thumbnail 15% smaller than before, its title at the top of the column beside it, then its
  description, cut off with an ellipsis where it would outgrow that column, and at the bottom right, level with the
  thumbnail's bottom edge, its date, runtime and rating followed by its play, watched and favorite buttons, about 23%
  smaller. The "Show more" button and the end time are gone. A collapsed episode is a single row.
- A hovered row shows its backdrop at once, sliding the last 0.4em in from the left over 120ms, instead of fading it
  in. The playing episode and the open season keep that backdrop, twice as strong while hovered. A hovered or pressed
  button shows no circle behind it; its icon fades to the accent color and grows bolder over 80ms. The buttons take the
  space between them, so no click falls through a gap.
- The list scrolls 38% as far per wheel step as the browser would, 76% while "Expand all items" is on, smoothly with a
  mouse wheel and at once with a trackpad. Clicking an episode to expand it keeps its top edge in place, then scrolls
  the list just enough to show all of it.
- Opening the popup no longer stalls playback. The episodes go into the list a few at a time over successive frames,
  the playing one first, and nothing makes the browser stop to lay out the page, which the old "Show more" check did
  for every description.

## 📸 Preview
<img src="https://github.com/Namo2/InPlayerEpisodePreview/blob/master/Images/preview.gif" width="550" height="450">

Used Theme: (SkinManager) Kaleidochromic
<br>
This preview is missing the new buttons for marking an episode as completed or favourite.

## 🔧 Installation

### Jellyfin Web Client (Server)

This fork is not in a plugin repository. To build it, run `npm ci` in `Namo.Plugin.InPlayerEpisodePreview`, then
`dotnet publish Namo.Plugin.InPlayerEpisodePreview/Namo.Plugin.InPlayerEpisodePreview.csproj -c Release`, which also
bundles the client script with webpack.

On a Debian package install reachable over key-based SSH, `./deploy.sh` (Git Bash on Windows) publishes the plugin,
packages it with a `meta.json`, removes every installed version of it, the stock plugin included, installs the new one
and restarts Jellyfin. It deploys to the `media` SSH host by default; `./deploy.sh --help` lists the options.

By hand: stop Jellyfin, remove any `InPlayerEpisodePreview_*` folder from the server's `plugins` directory, copy
`Namo.Plugin.InPlayerEpisodePreview.dll` from `Namo.Plugin.InPlayerEpisodePreview/bin/Release/net10.0/publish/` into a
new `InPlayerEpisodePreview_2.5.1.3` folder there, and start Jellyfin. File Transformation is not needed.

### Jellyfin Media Player (JMP) Desktop Client (Deprecated)
<details>
<summary> See instructions... </summary>

**Deprecated with JMP Version [1.11.0](https://github.com/jellyfin/jellyfin-media-player/releases/tag/v1.11.0)**

Because the new JMP client is using the current web player from the server itself, it is no longer needed to make any changes to the client code directly.

This is the recommended way to install the script on the desktop client.
If you don't feel comfortable editing the nativeshell.js file yourself (step 3 to 6), you can download the full release instead, which includes the script already added to the nativeshell.js file.
It is yet unclear if there could be potential issues, replacing the nativeshell.js file with the one from the release, so it is recommended to follow all steps below.

1. Download the latest release [JMP](https://github.com/Namo2/InPlayerEpisodePreview/releases/download/v1.1.0.0/inPlayerEpisodePreview-1.1.0.0-jmp.zip) or [JMP-full](https://github.com/Namo2/InPlayerEpisodePreview/releases/download/v1.1.0.0/inPlayerEpisodePreview-1.1.0.0-jmp-full.zip) (includes the script already added to the nativeshell.js file)
2. Extract the zip file into your Jellyfin directory (e.g. C:\Program Files\Jellyfin\Jellyfin Media Player)
3. Inside your Jellyfin directory follow the folder path "web-client\extension"
4. Open the "nativeshell.js" file in a text editor.
5. Inside the file find the section `const plugins = [];`. Add a new line at the start of the list and paste in `'inPlayerEpisodePreviewPlugin',`. The section should now look similar to this:
```javascript
const plugins = [
    'inPlayerEpisodePreviewPlugin',
    'mpvVideoPlayer',
    'mpvAudioPlayer',
    'jmpInputPlugin',
    'jmpUpdatePlugin',
    'jellyscrubPlugin',
    'skipIntroPlugin'
];
```
6. Save the file and restart the JMP client.
</details>

## 💡 Troubleshooting

### 1. The preview button isn't visible
The server adds the plugin's script tag to the page as it serves it, so the web client's files need no write access.
Check that the plugin shows as Active in Dashboard > Plugins, then reload the page. Its source should hold one
`<script plugin="InPlayerEpisodePreview" …>` tag, just before `</body>`.

<br/>
<br/>
If you encounter any error which you can't solve yourself, feel free to open up an issue.
<br/>Please keep in mind that any system is different which can lead to unexpected behaviour, so add as much information about it as possible.
<br/>Jellyfin logs and console logs from the browser (prefixed as [InPlayerEpisodePreview]) are always useful.

## Credits
The plugin structure is based and inspired on the [Jellyscrub](https://github.com/nicknsy/jellyscrub) plugin by [NickNSY](https://github.com/nicknsy).