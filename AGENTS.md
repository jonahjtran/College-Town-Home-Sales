# Project instructions

Project: a data website built from the College-town home sales dataset.

Rules:
- Plain HTML, CSS and JavaScript is the default, and libraries loaded with a script tag are fine. A framework that needs a build step, such as React, Vue, Svelte, Astro or Next.js, is allowed if I ask for one. If we switch to one, update .github/workflows/pages.yml so it builds the site and publishes the build output, and update these rules to match. Don't add server-side code unless I ask for it.
- GitHub Pages publishes the site from the repository root. Use relative paths (data/file.csv, not /data/file.csv) and match the exact upper and lower case of file names.
- The data is in data/college_town_home_sales.csv. Read docs/data_description_sheet.md before writing any analysis code, and follow its warnings. Read zipcode, county_fips and parcel_number as text.
- The same data is also in data/ as Excel, SQLite, DuckDB and Parquet files. Never edit any of the five dataset files (data/college_town_home_sales.*). Save any file made from them under a new name, and put the script that makes it in scripts/.
- Never invent or estimate numbers. Compute every number on the site from the data.
- Work in small steps. Before a large change, describe your plan and wait for my approval.
- After each change, tell me what you changed and how I can check it in my browser, on the live site or in the pull request. I don't install tools, run code or start a local server on my own computer, so don't ask me to.
- Never put passwords, API keys or other secrets in any file.
- .github/workflows/pages.yml publishes the repository's files to GitHub Pages, as they are, each time main is pushed. Only add a build step to it if we move to a framework that needs one.

## Assignment part 2: case study report

Turn the site into a detailed case study report paired with the interactives. Read docs/data_description_sheet.md before any analysis. We go through the questions one at a time: I direct how each is answered, so do one question per step and wait for my direction before moving on. Insights (P1, P2) come after Q1 to Q10 are done.

### Required site features (each is graded, 5 points)
1. **Filters and key numbers.** Filters for campus area or city, year, number of bedrooms, and price range. Key numbers (median sale price, number of sales) update automatically when filters change.
2. **Map filter.** Interactive map of campus or city locations. Selecting a location filters the related charts and numbers. The dataset has no campus coordinates: use the campus landmarks listed in the data description sheet, or place each city at the median latitude/longitude of its sales.
3. **Range filter with slider and number inputs.** For at least one of living area, distance from campus, or year built: a draggable range slider plus min and max number inputs, always in sync. A price range filter is welcome but does not count for this item.
4. **Home feature filter.** Garage, basement, or fireplace, with the choices Any, Yes, No, Unknown. Blanks are Unknown, never "No".
5. **Shareable filters.** Current filter settings are stored in the page address (URL), so a copied link restores the same view.
6. **Side-by-side comparison.** Select two campus areas or cities and compare at least median sale price and number of sales.
7. **Sortable table.** Results table sorts when a column header is clicked.
8. **Responsive layout.** Layout, charts and controls adapt to desktop, tablet and phone. No sideways scrolling on a phone.
9. **Light and dark modes.** A toggle switches modes. Charts, map and controls stay readable in both. (Dark mode was removed on 2026-12-01 and restored the same week by the user, now with a toggle button in the header, js/theme.js, and the choice remembered in localStorage.)
10. **Data and methods section.** States the price rule, how days on market is computed, how missing values are handled, and cites the dataset. Q1 to Q10 must use at least three different chart types (e.g. bar, line, scatter, histogram, box plot, slope chart).

### Analysis rules (apply to every question unless the question says otherwise)
- **Price scope:** sale_price from $10,000 to $5,000,000 inclusive. This is a scope rule, not a claim that other prices are all wrong. A "valid price" is a price in this range. Q2 and Q3 say when to use all rows instead.
- **Campus area** = the `university` column (11 values). **City** = `city` and `state` together, e.g. "Champaign, IL" (18 values).
- **Days on market** = contract_date minus list_date, in days. Only rows with both dates. A blank date is not zero.
- **Year and month** come from sale_date.
- Use the **median** unless a question asks for the mean.
- Rounding: whole dollars for prices, one decimal for everything else (more decimals are fine if they match when rounded the same way).
- Never remove rows because two sales share a street address. `listing_id` is the key.
- When cities or campus areas tie, report all of them.

### Question sections (Q1 to Q10)
Each question gets its own section labeled Q1 to Q10 with (a) a written answer stating the exact numbers (3 points) and (b) a chart showing the answer, with key values labeled on the chart or in a tooltip plus the written answer (2 points). Use at least three different chart types across the ten.

- **Q1 to Q6** always use the full dataset under the rules above. Site filters must NOT change them.
- **Q7 to Q10** depend on visitor settings. The chart and written answer must both update when settings change, computed from the data (never fixed numbers). Graders set their own values, so every input the question names must be settable (own controls or reused site filters). Q8 and Q10 need free number inputs for any amount, not just presets. Ranges and limits are inclusive (a $400,000 maximum includes a $400,000 sale). In Q7, Q8 and Q10 the price scope still applies (never count a sale above $5,000,000, even if a larger amount is typed). Q9 uses all rows. Filters may change the explore section and Q7 to Q10 only.

Questions:
- **Q1.** Which city has the highest median sale price? Show every city's median.
- **Q2.** Using ALL rows (no price rule), which city's mean sale price is furthest above its median, as a percent of the median, (mean - median) / median? Show mean and median of every city, and explain in one or two sentences what causes the largest gap.
- **Q3.** Rank cities by mean sale price twice: all rows, and only sale_price $10,000 to $5,000,000 inclusive. Which cities change rank and by how many positions? Rank 1 = highest mean.
- **Q4.** For each campus area, percent change in median sale price from 2024 to 2025. Which has the largest increase, and which have a decrease?
- **Q5.** For each campus area, median days on market. Which is slowest (highest), which fastest (lowest)?
- **Q6.** For each campus area, total annual property tax as a percent of total sale price: sum(tax_annual_amount) / sum(sale_price). Use rows with a valid price and tax_annual_amount > 0 and < 10% of the sale price (a few tax amounts are obvious errors, one is $1,000,000,000). Which area has the highest tax burden, which the lowest?
- **Q7.** For a selected number of bedrooms (exactly that number), which city has the lowest median sale price? Show every city's median sale price and number of sales for that bedroom count.
- **Q8.** For a selected price range, which city has the shortest median days on market? Show every city's median days on market and number of sales used.
- **Q9.** For a selected city and year, how many sales per month, January to December? Use all rows with a sale date. Identify the month with the most sales.
- **Q10.** For a selected campus area, maximum budget and minimum number of bedrooms: median miles_to_campus and number of sales meeting the conditions.

Each question is worth 5 points. For Q7 to Q10, both answer and chart must be right at the graders' settings.

### Insights section (titled "Insights", done after Q1 to Q10)
Each answer is about 150 to 300 words, specific and supported. Numbers must match the site. Read them back to me before merge.
- **P1. Data quality (5 pts).** Pick one problem from "Five things that will bite you" in docs/data_description_sheet.md. Explain how it was handled and how it changed results, with numbers (a median, mean or ranking before and after the rule) and at least one chart or table.
- **P2. Working with a coding agent (5 pts).** How using a coding agent differed from doing the analysis in pandas or SQL in a Jupyter notebook, and which I prefer. Use specific examples from this project (a faster step, a mistake the agent made and how I caught it, something harder in a notebook). This describes MY experience, so ask me what happened rather than inventing it.

### Style guidelines
The site must look like a finished, professional product, not a first draft. Graded on overall impression; each of items 1 to 6 is rated Polished, Acceptable or Rough (zero only if not attempted). If a request of mine conflicts with these guidelines, tell me before implementing it.
1. **Typography.** Use a free, open-source font (e.g. from Google Fonts), never a paid font or the browser default. Headings, body text and captions must be easy to tell apart.
2. **Color palette.** A small, defined set of colors (CSS variables), used consistently across charts, map and controls. When an answer is one city or a few (e.g. Q1, Q7, Q8), highlight them in an accent color and keep the rest in a quieter color.
3. **Layout and spacing.** Consistent spacing, aligned elements, clearly separated sections. Nothing cramped or scattered.
4. **Controls and interactive details.** Controls are styled to match the site, not plain browser defaults. Sortable column headers use proper icons (not text arrow characters) and show which column is sorted and in which direction. Buttons and controls have hover states and a visible keyboard focus.
5. **Chart finish.** Every chart has a title and axis labels. Numbers are formatted ($410,000 and 7.6%, never 410000 or 0.0755). Labels never overlap or get cut off. Tooltips match the site's style. Charts follow the light/dark theme.
6. **Finishing touches.** A loading message while data loads, a friendly message when filters match no sales, a real page title in the browser tab, consistent wording and capitalization, and no leftover template or placeholder text.
7. **Design rounds.** After the first working version, improve the design over at least three rounds. Each round is its own commit or pull request with a short description of what changed, so the rounds are visible in the history. Don't commit or open a PR without my go-ahead; propose the round and its description first.

### Answer formatting: consulting-report (McKinsey-style) look
Applies to every Q1 to Q10 section and the Insights. Use the McKinsey *format*, NOT the McKinsey color scheme (no McKinsey blue).
- **Action title.** Each section heading states the answer as a full-sentence takeaway (e.g. "Q1. Champaign, IL has the highest median sale price at $X"), with the question label (Q1 to Q10) kept visible. Numbers in titles are computed from the data and update for Q7 to Q10.
- **Answer first.** Lead with the exact answer in one or two sentences, then 2 to 3 short supporting bullets (the "so what"). No long paragraphs.
- **Numbered exhibits.** Each chart is an "Exhibit" with a bold descriptive title, a unit subtitle (e.g. "Median sale price, USD"), and a "Source:" line citing the dataset plus the rule used (price scope, days on market, etc.) and the number of sales (n).
- **Clean charts.** Minimal gridlines, no chart borders or 3D, direct data labels on bars or points instead of heavy legends, sorted bars (usually descending), answer city or cities in the orange accent and all others in a quiet pastel or neutral. Callout annotation for the key value.
- **Layout.** Generous white space, thin rule lines between sections, left-aligned text, a consistent grid. Short sentences, parallel structure, sentence-case headings.
- **Palette: orange plus pastels.** Define as CSS variables with light and dark variants (the dark set is in :root[data-theme="dark"]). Orange is the single accent for highlighted answers and key controls. Pastels (soft peach, sand, sage, powder blue, lavender) and warm grays are for secondary series and backgrounds. Keep text contrast readable in both themes, and never rely on color alone (use labels too).
