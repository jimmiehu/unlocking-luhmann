# Unlocking Luhmann explorer

This repository holds the code and the data of a web page. The page is for reading the book *Unlocking Luhmann: A Keyword Introduction to Systems Theory* by Claudio Baraldi, Giancarlo Corsi and Elena Esposito (Bielefeld University Press, 2021).

The live page is at **https://luhmann.observer/**.

The book explains 65 concepts of Niklas Luhmann's systems theory, one entry per concept. Inside an entry, an arrow (→) marks a reference to another entry. The page shows all 65 entries with the book's own text, without changes. On the page, every arrow is a link, and a network shows all 485 references between the entries. The page also offers the seven ways of reading that the book proposes, as paths through the network.

The page is not connected with the authors or the publisher, and they have not endorsed it.

## What is in this repository

| Path | What it is | Licence |
|---|---|---|
| `build.py` | The script that builds the page and that reads the book's text from the PDF | MIT |
| `src/explorer.html` | The page template, with the network, the search, the ways of reading and a self-test | MIT |
| `src/lanes-ui/` | Lanes UI, the design system that the page uses | MIT |
| `src/lanes-ui/fonts/` | The display font Unbounded | SIL Open Font License 1.1 |
| `data/manifest.json` | An index of the 65 entries: terms in English and German, pages, authors, the cross-references and the seven ways of reading | MIT |
| `data/explorer.json` | The text of the 65 entries and of the chapter "Ways to Read this Book", read from the PDF | CC BY-ND 4.0 |

## Licences

Two licences cover this repository, plus one for the font.

- The code and the index in `data/manifest.json` are under the MIT licence. The licence text is in [LICENSE](LICENSE). The code is `build.py`, `src/explorer.html` and the two Lanes UI files in `src/lanes-ui/`. The MIT licence does not cover the book's text or the font.
- The book's text is © 2021 Bielefeld University Press, an imprint of transcript Verlag, and is licensed under [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/). The file `data/explorer.json` and every page built from it contain this text. You may share the text, including for commercial use, under the conditions of the licence. The main conditions are: credit the book, link to the licence, keep the notices and share no changed text. Read [LICENSE-BOOK.md](LICENSE-BOOK.md) before you share a built page or work with the data.
- The display font Unbounded is under the SIL Open Font License 1.1. The licence text is in [src/lanes-ui/fonts/OFL-unbounded.txt](src/lanes-ui/fonts/OFL-unbounded.txt).

## Build the page

You need Python 3.9 or newer. The build uses no other packages.

```bash
python3 build.py page
```

The command writes `dist/index.html`. The file holds everything the page needs, so it opens in any browser, and it works offline and without a server.

The option `--out` writes the page to another path. The option `--fathom SITE_ID` adds the tag for Fathom Analytics. The live site uses this option, and a copy of your own does not need it. The option `--link-ui PATH/` makes a page that links the two Lanes UI files at that path instead of containing them. This option helps while you work on Lanes UI itself.

## Test the page

Open the built page in a browser, then add `?selftest=1` to its address, for example `file:///path/to/dist/index.html?selftest=1`. After about one second, a test report appears at the bottom of the page. The test opens all 65 entries, follows each way of reading to its last entry and checks the links, the footer and the licence notice. The last line of the report says `RESULT: PASS` or `RESULT: FAIL`.

Run the test once in a window that is at least 1000 pixels wide and once in a narrower window. A wide window shows the ways of reading as tabs, and a narrow window shows them in a dropdown. A wide window also shows the dropdown if the tabs do not fit on one row, for example with a large default font. The test checks the version that is on screen.

## Read the text from the PDF again

You need this step only if you want to check the text or change how the script reads the PDF. The page itself is built from `data/explorer.json`, which is in this repository.

1. Download the open-access PDF of the book from the publisher: https://bielefeld-university-press.de/downloads/baraldi_corsi_espositio_unlocking_luhmann.pdf
2. Install poppler, which provides `pdftohtml`, `pdftotext` and `pdftoppm`. On macOS, run `brew install poppler`. On Debian or Ubuntu, run `apt install poppler-utils`. The word list `/usr/share/dict/words` comes with macOS. On Debian or Ubuntu, the package `wamerican` provides it.
3. Run `python3 build.py extract --pdf path/to/the/book.pdf`.
4. Run `git diff data/explorer.json`. If git shows no difference, your run produced exactly the same text as the one in this repository.

The script keeps the output of `pdftohtml` in the folder `.cache/` and uses it again on the next run. Delete `.cache/` after you change the PDF or the version of poppler.

The script reads each entry from the PDF with `pdftohtml` and keeps italics, bold, paragraphs and lists. It joins words that the printed book splits at the end of a line. To decide whether a joined word keeps its hyphen, the script counts how the book writes the word elsewhere. When the book does not use the word elsewhere, the script looks the word up in the system word list at `/usr/share/dict/words`. A computer without that list can therefore join a few words differently, and the script prints a warning in that case. The script also turns each arrow into a link to the entry that the arrow names. `pdftoppm` makes the image of Table 1.

Then the script compares the letters and digits of every entry with a second extraction by `pdftotext`. This check does not cover punctuation, hyphens, spaces or italics. The run reports how many entries passed the check. In the version in this repository, all 65 entries pass. That version was made on macOS with poppler 26.04.

## How the page differs from the printed book

The licence allows technical changes that are needed to show the work in another medium (Section 2(a)(4) of CC BY-ND 4.0). The project intends to make only such changes. The page makes these changes to the form of the text and does not change its words:

- The layout was changed for the web. Line breaks and page headers were removed, and words split at the end of a line were joined.
- The book's arrows were turned into links. One arrow stays plain text: the arrow to "persons" in the entry Identity/Difference, because the book has no entry with that name.
- Table 1 in the entry "Symbolically Generalized Media" is shown as an image of the printed page.
- The chapter "Ways to Read this Book" is shown in parts, each part next to the path it describes.

The network, the search, the ways of reading as paths, the names of the ways and all other labels around the text were made for this page. They are not part of the book, and the page says so in its footer. When you point at a concept in the network, the page shows the first sentence of its entry. The foreword, the preface, the introduction and the list of Luhmann's works are not on the page.

## Contributing

Reports and improvements are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, because the book's text must stay unchanged.

## Credits

- The book: Claudio Baraldi, Giancarlo Corsi and Elena Esposito, *Unlocking Luhmann: A Keyword Introduction to Systems Theory*, translated by Katherine Walker, Bielefeld University Press, 2021, https://doi.org/10.14361/9783839456743.
- The page and Lanes UI: [Simon Höher](https://simonhoeher.com).
- The font Unbounded: The Unbounded Project Authors, https://github.com/googlefonts/unbounded.
