# AdaptiveChart

A browser-based prototype for an Adaptive Chart Recommendation System.

## Run locally
Because the JavaScript uses ES modules, run the project through a local web server rather than opening `index.html` directly.

With Bun:
```bash
bunx serve .
```
Then open the local URL shown in the terminal.

Alternatively, use the VS Code Live Server extension.

## Features
- Learner assessment (education level, field of study, learning goal, chart experience, confidence, learning approach and learning challenges)
- Built-in sample bank transaction dataset
- CSV upload and automatic column/type analysis
- Recommendation scoring using learner profile (35%), dataset suitability (40%) and behavioural history (25%); learner challenges and confidence adjust profile suitability
- Five chart types: bar, line, pie, scatter and doughnut
- Chart preview using Chart.js
- Interaction and rating history
- Simulated feedback event
- LocalStorage persistence

## CSV format
The analyser attempts to identify date, category and numeric measure columns from common header names. For the best results, include columns such as `date`, `category`, `amount`, and optionally `type` and `description`. CSV parsing supports quoted fields and commas inside quoted values.

## Important implementation note
This is a client-side academic prototype. Profiles, uploaded data and interaction logs are stored in the current browser using LocalStorage. It is not yet a multi-user production system, and simulated events are labelled as simulated in the project demonstration. Chart.js is loaded from a CDN, so an internet connection is needed for chart rendering.

## Suggested next research/engineering steps
1. Validate recommendations against a labelled set of user scenarios.
2. Separate simulated logs from observed user interactions in exported experiment data.
3. Add export of interaction logs and recommendation scores to CSV.
4. Add a backend/database if multiple users need separate accounts or shared experiment records.
5. Evaluate recommendation quality using a defined metric and report the experimental method.
