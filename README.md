# Heat switch: gas or heat pump

An installable web app that decides, hour by hour, whether a gas boiler or an air-source heat pump is cheaper to run.

- Break-even COP from your electric and gas rates and boiler efficiency, with a dated rate calendar
- Heat pump COP curve (NEEP data), part-load interpolation, defrost penalty and field derate
- 7-day hourly forecast from Open-Meteo, colored by the cheaper fuel
- Heat-loss fit from an Emporia Vue export plus historical temperatures
- Profiles: settings stay in your browser; export/import a JSON profile to move between devices

Static site: open `index.html`, or serve the folder with GitHub Pages. No build step.
