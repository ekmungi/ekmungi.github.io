---
# The story of the project "face-detection-and-identification", moved from its former project page into a post that names the project. The text is unchanged.
# Research project: face detection, expression and identity. This short post was the project's page; the series of posts tells the whole study.
# Facts come from the full run of 4 November 2026 and the real-face test that followed, checked on 2026-11-05.
title: "Face detection, identification and expression classification"
date: 2026-11-05
summary: "A study of how face detection, identification and expression classification work, built from published designs and trained in about an hour on one rented GPU, with an identity network that learned only from rendered faces."
tags: ["computer vision","face recognition","machine learning","PyTorch"]
project: face-detection-and-identification
draft: true
updates:
  - date: 2026-11-04
    text: "First full run, 64 minutes on one A100 GPU: the detector and the identity network met their targets on the planned tests, and the expression network missed its target."
  - date: 2026-11-04
    text: "Real-face test on the 102 people of the Face Research Lab London Set: the identity network ranks people well, but the thresholds set on synthetic faces name almost every stranger."
  - date: 2026-11-05
    text: "Corrections after a fact check: the detector is below YuNet's released checkpoint on all three WIDER FACE lists, and the identity score through my own alignment falls from 0.938 to 0.793 on the same images."
---

In collaboration with Claude Code, this study builds a small face detector, identity network and expression classifier from published designs, in order to understand how each one works and where it can be improved. The blog post tells the whole story, with the state of the art, the notebook, the results and where the pipeline fails on real faces.
