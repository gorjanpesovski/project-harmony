# Harmony

The master atvise project that all new projects are built from, with its versions. Harmony shows the object types and library of the master in the browser and keeps every saved version in Git. Changes are made in atvise. Harmony itself writes to `nodes.db` only when an administrator approves a proposal.

## Run

Needs Node 22.13 or newer and Git.

```
npm install
npm run build
npm start          # http://127.0.0.1:5280
```

`npm run dev` for development, `npm test` for the tests. The server only listens on this machine.

## Views

| View | What it does |
|---|---|
| Parts | The version and latest change, and every object type, display and script with its picture, code, SVG or XML, parameters, nodes and versions. |
| Changes | What differs from the last version. Pick parts, describe the change, save. |
| Proposals | New parts and changes that somebody wants in the master, and the decision about them. |
| History | Saved versions and the parts in each. |
| Toolkit | Colour palettes, links, Claude skills, design principles and any other notes. Not part of the versions. |

Opening a folder shows pictures of all displays in it. The icons in the tree show what a line is: object type, display, script, quick dynamic or folder.

The badge of a part is the version it last changed in. From 1.0.0, a fix saves as 1.0.1, a change as 1.1.0 and a big change as 2.0.0.

"Download" on the Parts page lets you choose everything, folders, parts or single files. One file comes as it is, more come as a zip. The Code tab also has a download of only the code.

Harmony reads `nodes.db` again when you open a view or come back to its window.

## Proposals

Anyone who can sign in can add parts and edit the ones that are there. Both wait for an administrator.

"Add a part" and the + at every folder take displays (.svg) and scripts (.xml, or only the code), or parts from the `nodes.db` of another project, which is also the way for object types.

"Edit" on a part opens the text of its displays and scripts, to change it there or replace it with a file. The default values of an object type and names can't be changed this way, and nothing can be deleted. If the part changes in the master before the decision, the change can't be approved any more, so nobody's work is overwritten.

An administrator sees the pictures, code and parameters, for a change what is different, and what may be a problem: links to parts the master does not have, and fixed addresses of a site. Approving writes it into `nodes.db`. The parts then show in Changes until a version is saved. atvise must not have the master open while that happens, otherwise Harmony refuses and nothing changes. The master from before each approval stays in `master/backups`, the last ten.

Displays from another project can stay in their folder or go to one of the master. Links between them are then changed to the new place.

## Users

The first visit creates the administrator. Everyone who signs in can view, save versions and edit the Toolkit, and their name is saved with each version. Administrators also decide about proposals, and add and remove users, from the menu with their name.

If nobody knows an administrator password any more, delete `users.json` in the Harmony folder and set up again. Whoever can open that folder can do this, so signing in shows who changed what and does not protect the files.

## Pictures

Pictures use the default parameters and do not run scripts, so what a script draws is missing.

## What is versioned

- `ObjectTypes.PROJECT`
- `SYSTEM.LIBRARY.PROJECT`: displays and scripts. Harmony shows `OBJECTDISPLAYS` as T3-Tech and the other folders with normal names, such as Server scripts. In atvise they keep their names.
- `SYSTEM.LIBRARY.CAREL` is only read, to leave out the copies of it in the project library that were not changed

Nothing else in the master has versions: library resources and translations, `SYSTEM.LIBRARY.ATVISE`, `AGENT.DISPLAYS`, archives, users and connections.

Timestamps are ignored, so saving a display without changing it is not a change.

## Storage

`%USERPROFILE%\Harmony`, or the folder in `HARMONY_HOME`:

```
master/nodes.db    the master project
master/backups/    the master from before each approved proposal
master.json        optional, {"path": "..."} when the master is somewhere else
master.git         the versions, a bare Git repository with a tag for each
users.json         accounts, passwords only as scrypt hashes
session.key        signs the cookies of signed-in users
proposals/<id>/    proposal.json, nodes.db with only its own nodes, before.db with a changed part as it was
toolkit/           toolkit.json with palettes, links and notes, skills/<name>/ with the files of a skill,
                   removed/ with deleted and replaced skills
```

Files are stored byte for byte. `nodes.json` lists the nodes of an object type with their data types and default values.

## The first version

1.0.0 is a finished project without its site, made with `scripts/build-master.js`. The rules for what belongs to a site are at the top of that script. After that `scripts/clean-object-types.js` kept three object types: JOY_5DO (was JOY_5DO_NEW), Scheduler (was New_Scheduler) and Scheduler_4_Modes (was New_Scheduler_4Modes). `scripts/structure-library.js` sorted the T3-Tech displays by what they are for, gave them English names without numbers and updated the links to them; its list shows the old and new name of each display. `scripts/restyle-icons.js` gave nine HVAC icons the look of Heat_Exchanger and Storage_Tank. `scripts/match-network-icons.js` deleted Chiller and Expansion_Vessel and gave the Network icons the colours and size of IP_Device. `scripts/fix-system-addresses.js` pointed the links to `AGENT.OBJECTS.00_DO_NOT_CHANGE`, which does not exist any more, to `Server.System_Variables`. `scripts/add-furniture.js` added the furniture of Pathfinder's Floor plan and the two recuperation units of Auto AHU, in place of six old drawings. `scripts/move-main-screen.js` moved Heating_Station.Overview to its own folder Main_Screen. `scripts/retire-displays.js` restyled Pump and Check_Valve and took unused displays out; its list shows which ones. 1.0.0 was then made again with that content. The master and versions from before are in the same folder as the older base, `%USERPROFILE%\Harmony\retired`.

## Code

- `server/nodesdb.js`: reads `nodes.db` and decodes the OPC UA values
- `server/components.js`: groups nodes into parts
- `server/inspect.js`: finds the code and parameters of a part
- `server/picture.js`: draws a display with the displays embedded in it
- `server/store.js`: Git
- `server/proposals.js`: proposals
- `server/nodeswrite.js`: adds nodes to a `nodes.db` and changes their content, the only code that writes to one
- `server/master.js`: ties these together for the pages
- `server/compare.js`: line differences
- `server/zip.js`: packs downloads
- `server/users.js`: accounts and signing in, `hooks.server.js` asks for it on every page
- `server/toolkit.js`: the toolkit, `server/toolkit-start.js` is what it starts with
- `version.js`: version numbers
