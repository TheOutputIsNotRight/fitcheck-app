---
title: FitCheck API
emoji: 🧭
colorFrom: indigo
colorTo: green
sdk: docker
app_port: 7860
pinned: false
short_description: Career map, job-family classifier and CV-job fit API
---

# FitCheck API

Backend for FitCheck: a Gaussian Mixture career map, a linear-SVM job-family classifier and a
logistic-regression fit model, served with FastAPI. Source: https://github.com/TheOutputIsNotRight/fitcheck-app

CVs are processed in memory and never stored. Live jobs come from the Arbeitnow job board API.
Occupation data: O*NET 31.0, U.S. Department of Labor/ETA, CC BY 4.0.
