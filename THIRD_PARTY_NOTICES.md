# Third-party notices

AI-Video Studio is released under the MIT License (see [LICENSE](LICENSE)). Some files in this
repository come from, or are adapted from, other people's work and keep their own licence. This
file lists them.

## Lemo-Opuscar (code)

The studio uses the [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) style library, which
you install separately (it is not bundled here). Some example projects contain code forked or
adapted from its demos:

- `projects/teardown-launch/engine/` (`toon.js`, `icons.js`, `chars.js`): forked from the
  "Mid-century Cartoon" style engine, then changed for this film.

That code is under the MIT License:

```
Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab
https://github.com/lemomo-ai/lemo-opuscar

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial
portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
USE OR OTHER DEALINGS IN THE SOFTWARE.
```

The Lemo-Opuscar docs (its `*.md` guides and `STYLE.md` files) are under CC BY-NC 4.0 and are not
copied into this repository. Read the library's own `LICENSE` before redistributing anything from it.

## Example projects: media, fonts, voices and music

Each folder in `projects/` has a `CREDITS` file naming the fonts, voice models, sample libraries
and other material its film uses, with their licences. Those items keep their own licences (for
example SIL OFL 1.1 for fonts, Apache-2.0 for Kokoro TTS, CC0 and CC BY 4.0 for samples). Fonts,
audio and rendered video are not committed; the build scripts download or generate them.

If you publish a film that uses the "MuldjordKit" drums (CC BY 4.0), include the attribution line
given in that project's `CREDITS`.

## Names, brands and client content

The example project is a real product film. The names, marks and content of the products and
businesses in it (Teardown AI, Rahaar and the KOA report shown in the film) belong to their owners. The MIT License covers the code, not those names, logos,
trademarks or client content. Use the example to learn from and build your own films, not to
reuse those brands.

The same goes for "Claude" and "Claude Code", which are Anthropic's trademarks. This project is
independent and is not made or endorsed by Anthropic.
