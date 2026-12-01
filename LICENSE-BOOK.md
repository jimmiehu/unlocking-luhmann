# The book's text: CC BY-ND 4.0

The file `data/explorer.json` and every page built from it contain the text of this book:

> Claudio Baraldi, Giancarlo Corsi and Elena Esposito. *Unlocking Luhmann: A Keyword Introduction to Systems Theory*. Translated by Katherine Walker. Bielefeld: Bielefeld University Press, 2021. https://doi.org/10.14361/9783839456743

The text is © 2021 Bielefeld University Press, an imprint of transcript Verlag. The publisher licenses it under the Creative Commons Attribution-NoDerivatives 4.0 International licence (CC BY-ND 4.0). The full licence is at https://creativecommons.org/licenses/by-nd/4.0/legalcode. The MIT licence of this repository does not apply to the book's text.

## What the licence allows

The following list is a short summary of the licence for this repository. The licence text itself is the binding version, and this summary is not legal advice.

- You may copy and share the text in whole or in part, in any medium or format, including for commercial use.
- You must credit the book as shown above, give a link to the licence, keep the notices and say whether changes were made.
- You must not share a changed version of the text. Summarising, translating or rewriting the text counts as a change. Sharing part of the text without changes is allowed.
- Technical changes that are needed to show the text in another medium or format are allowed (Section 2(a)(4) of the licence). The project intends to make only such changes. The README lists them under "How the page differs from the printed book".
- The publisher states in the book that the licence does not cover content that is not original to the book, such as quotations from other works. Reusing such content on its own can need the permission of its rights holder.
- The disclaimer of warranties and the limitation of liability in Section 5 of the licence apply.

## What this means for this repository

- Never edit the text in `data/explorer.json` by hand. If the text differs from the printed book, fix the extraction in `build.py` and run `python3 build.py extract --pdf path/to/the/book.pdf`. Errors that the printed book itself contains stay in the text.
- The footer of the built page contains the credit, the licence link, the disclaimer and the list of changes. Keep the footer when you share a built page.
- The network, the search, the paths, the names of the ways of reading and all other labels around the text were made for this page. They are not part of the book, and a page that shows them must not present them as the book's text.
- This project is not connected with the authors or the publisher, and they have not endorsed it.
