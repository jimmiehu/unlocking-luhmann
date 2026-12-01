# Contributing

Reports and pull requests are welcome. The book's text is licensed under CC BY-ND 4.0, so it must stay exactly as the book prints it. Please read [LICENSE-BOOK.md](LICENSE-BOOK.md) before you start.

## Report a problem

Open an issue on GitHub. If the text of an entry differs from the printed book, name the entry and the page of the PDF where the book shows the text differently. A fix for the text always changes the extraction in `build.py`. Nobody edits `data/explorer.json` by hand. Errors that the printed book itself contains stay in the text.

## Change the page

1. Edit `src/explorer.html`.
2. Run `python3 build.py page`.
3. Open the built page in a browser and add `?selftest=1` to its address. Run the test once in a window that is at least 1000 pixels wide and once in a narrower window. Both reports must end with `RESULT: PASS`.
4. If you add a feature, add a check for it to the function `selftest` in `src/explorer.html`.

## Change the extraction

1. Edit `build.py`.
2. Run `python3 build.py extract --pdf path/to/the/book.pdf`. The run must report that the letter check passed for all 65 entries.
3. Run `git diff data/explorer.json` and explain every change in your pull request.

## Lanes UI

The files in `src/lanes-ui/` are a copy of Lanes UI, the design system of the page. Please keep changes there small and say in the pull request why the page needs them, because a later copy of Lanes UI replaces these files.

## Text on the page

The page's own text uses plain English: short, complete sentences that each name what they talk about. The page uses no em dashes and no semicolons, and the self-test checks this on the start view.

## Licence of contributions

By contributing code, you agree that it is licensed under the MIT licence of this repository. Contributions cannot change the book's text.
