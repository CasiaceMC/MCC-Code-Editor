# MCC Code Editor

This is a mobile-first code editor specialized for Minecraft Bedrock add-on creation.

## Note Before Use!

Before using this tool, please know that it is still in its development stage. If you are looking for a reliable, long-term code editor, I suggest finding another one. I am not responsible for any broken or lost projects, so please use caution and make backups if you plan to use it.

You are free to use and modify my code in your own projects, just remember to give proper credit to me as well as all the third-party tools and resources credited below.

## Supported Files

* **JavaScript:** suggestions and error checking with the Minecraft Script API types.
* **JSON:** schema suggestions and checks for behavior and resource pack files.
* **Molang:** colors and suggestions inside JSON strings.
* **`.material`:** JSON colors, schema check and comments.
* **`.lang`:** colors and checks for missing `=`, duplicate keys and unlisted languages.
* **`.mcfunction`:** colors, command suggestions and unknown command warnings.
* **Images and audio:** preview for `.png`, `.jpg`, `.tga`, `.ogg` and `.wav`.
* **`.mcstructure`:** kept and exported, but cannot be opened.

Text files over 2 MB cannot be opened.

## Credits & Acknowledgments

* **Monaco Editor:** Built with [Monaco Editor](https://github.com/microsoft/monaco-editor) by Microsoft (MIT License), bundled locally and pinned to version 0.55.1. See `assets/monaco/` for its `license` and `ThirdPartyNotices`.
* **Minecraft Script API Type Definitions:** TypeScript declaration files from the [`@minecraft/server`](https://www.npmjs.com/package/@minecraft/server) and [`@minecraft/server-ui`](https://www.npmjs.com/package/@minecraft/server-ui) npm packages by Mojang. The app downloads the latest stable versions through [jsDelivr](https://www.jsdelivr.com/). Check each package's own license on npm before redistributing it.
* **Minecraft Bedrock JSON Schemas:** JSON schemas from [Blockception's Minecraft Bedrock JSON Schemas](https://github.com/Blockception/Minecraft-bedrock-json-schemas) (BSD-3-Clause License, Copyright (c) 2020 Blockception Ltd; the repository also states its content uses Microsoft's [CC-BY-4.0 and MIT licenses](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/LICENSE)). They are downloaded on demand from the repository's `main` branch through jsDelivr, version-checked with the GitHub API. The app patches a few of them after loading.
* **Commands and Molang Data:** The command list and Molang query list come from Mojang's [bedrock-samples](https://github.com/Mojang/bedrock-samples). They are downloaded on demand from GitHub and are not bundled with this project. (c) Mojang AB, all rights reserved; use of those files is subject to the [Minecraft End User License Agreement](https://www.minecraft.net/en-us/eula).
* **Lucide Icons:** Icons from [Lucide](https://lucide.dev) (ISC License, with some derived from [Feather](https://feathericons.com) under the MIT License). Some files are renamed. See [`assets/icons/LICENSE`](assets/icons/LICENSE).

## Disclaimer

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

If any design details or features look similar to another project or tool, it is purely a coincidence or inspiration. I never intend to copy or steal anyone's work, and I respect creators' efforts. If anything appears too close, I apologize for it.

This project is provided for general open-source and educational use only. I am not a legal expert, so please review the respective licenses of any third-party tools or libraries if you plan to reuse or distribute them.
