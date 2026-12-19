# MCC Code Editor (Beta)

A web-based code editor and Progressive Web App (PWA) for editing code and Minecraft Bedrock add-on files.

## Note Before Use!

Before using this tool, please know that it is still in beta—and it might never leave its beta state. If you are looking for a reliable, long-term code editor, I suggest finding another one. I am not responsible for any broken or lost projects, so please use caution and make backups if you plan to use it.

You are free to use and modify my code in your own projects, just remember to give proper credit to me as well as all the third-party tools and resources credited below.

## Credits & Acknowledgments

* **Monaco Editor:** Built with [Monaco Editor](https://github.com/microsoft/monaco-editor) by Microsoft (MIT License), bundled locally and pinned to version 0.55.1. See `assets/monaco/` for its license and `ThirdPartyNotices.txt`. The app only checks for newer releases and never updates it automatically.
* **Minecraft Script API Type Definitions (`.d.ts`):** TypeScript declaration files from the [`@minecraft/server`](https://www.npmjs.com/package/@minecraft/server) and [`@minecraft/server-ui`](https://www.npmjs.com/package/@minecraft/server-ui) npm packages. They are not bundled. The app downloads the latest stable versions through [jsDelivr](https://www.jsdelivr.com/) when you press Install or Update in Settings, and stores them in your browser. Check each package's own license on npm before redistributing it.
* **Minecraft Bedrock JSON Schemas:** JSON schemas from [Blockception's Minecraft Bedrock JSON Schemas](https://github.com/Blockception/Minecraft-bedrock-json-schemas) (BSD-3-Clause license; the repository also states its content uses Microsoft's [CC-BY-4.0 and MIT licenses](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/LICENSE)). They are downloaded on demand from the repository's `main` branch through jsDelivr, version-checked with the GitHub API, and stored in your browser.

## Disclaimer

If any design details or features look similar to another project, it is purely a coincidence or inspiration. I never intend to copy or steal anyone's work, and I respect creators' efforts—if anything appears too close, I apologize for it.

This project is provided for general open-source and educational use only; I am not a legal expert, so please review the respective licenses of any third-party tools or libraries if you plan to reuse or distribute them.
