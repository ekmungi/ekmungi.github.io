---
title: "Learning to use Claude Code as a research partner"
date: 2026-11-07
summary: "Why I set out to use Claude Code as a research partner for learning new technology alongside a full-time job, what happened when I let it do all the work, and how I changed the way I use it. It introduces a three-part study of face detection, identification and expression classification."
tags: ["Claude Code", "AI", "research", "face recognition"]
project: face-detection-and-identification
draft: true
---

## Why I started this

I work full time as a product manager, and most of my day goes to what product managers normally do: meetings, negotiations, prioritisation, documentation and presentations. At heart, however, I am a researcher and an innovator. I enjoy building things and learning about new areas of technology, including how they work and where they stop working, and I learn best when I get my hands dirty in the process. The difficulty is time. A research project in an unfamiliar field normally needs long, uninterrupted stretches of reading and coding, and my week does not have many of those.

I wanted to find out whether Claude Code could close that gap by acting as a research partner. By a research partner I mean a collaborator that finds the relevant literature, prepares learning material on a topic for me, and carries out the tasks I delegate to it, such as writing code and running experiments, while I fit the thinking and the reviewing into the time I have. I also wanted to learn where the limits of such a partnership lie.

## The first attempt: Claude Code did everything

My first approach was to let Claude Code do everything. I described the goal, and it set up the pipeline end to end: it chose the models, wrote the code, trained the networks on a rented GPU in Google Colab and reported the results. As a way of getting a working pipeline quickly, this worked well.

The difficulty came when I tried to interpret the results. I did not know what the annotations in the training data looked like, which loss functions are normally used for these tasks, or why one model had been chosen over another. Without knowing in detail what Claude Code had done, I could not judge whether a number was good or what should change next. If someone had asked me how face detection or face identification is done, I would not have been able to suggest anything, even though a working pipeline existed.

## Stepping into the details

So I stepped into the details and asked Claude Code to explain what it had done. This became an iterative process. Each time I could not interpret something, I asked for the material that would let me understand it, and each round improved the way I work with it.

Over several rounds, I turned what I had learned into updates to [Jeeves](/projects/jeeves/), the Claude Code plugin in which I keep the methods I use across my work. The updates added skills that run experiments on Google Colab, that connect Claude Code to research tools such as Perplexity for finding state-of-the-art papers, and that guide a research project from the first question to the interpretation of the results. With these skills, the workflow for this study became the following:

1. Claude Code searches for the relevant papers and the current state of the art, and proposes a shortlist that explains why each paper is relevant.
2. It prepares a study guide from the shortlisted papers, which explains how each method works, how the data is annotated and how the results are measured.
3. I work through the study guide and discuss each paper and each study with Claude Code until I understand why a particular approach is chosen.
4. Claude Code proposes the simplest approach that is good enough to learn from, and once I agree, it implements it, trains it and compares its performance with the published state of the art.
5. I review the results, and Claude Code analyses where the method fails and how it could be improved.

I do not write the implementation myself. My aim is to understand the workflow well enough to follow every decision, and then to go into the details of what is missing and what can be improved.

## What it is like

With an assistant this capable, the easiest path is to let it do all the work and sit back. It produces code that runs and results that look plausible, and it is tempting to accept them as they are. I found that this slope is very easy to slide down, and that at the bottom of it I had learned almost nothing. The study guides and the discussions take more of my time, but they are what make the results mean something to me.

Working this way also showed me where Claude Code needs checking. Its first drafts of the write-ups for this study were far too long and read as if a machine had written them, and it took several rounds of feedback before they read the way I wanted. It sometimes took my instructions too literally. When I asked for simple language, for example, it produced short, clipped sentences that left out the context a reader needs. It also made confident claims that were not necessarily accurate. An early comparison placed the detector's performance above that of a published detector called YuNet, and an independent check later showed that the detector scores below YuNet's released model. None of this stopped the work, but it means that I have to know enough about a topic to ask the right questions, and that every claim needs an independent check.

## Why faces

I chose face recognition as the first application of this way of working for two reasons. It is the field in which I knew least about the state of the art, which made it a fair test of how much a research partner can help with learning. It also leads towards something I want to build at home. We keep our family photos on a NAS, a network storage drive at home, and I would like to build a conversational search tool for them, so that I can ask for the pictures of a particular person, or of a particular kind of moment, and get back a shortlist. Detecting faces and recognising whose they are form the first building blocks of such a tool. Expression classification was part of the study from the start, although, as part 3 explains, I will probably drop it.

## The three parts

Each part follows the same path. It starts with what the data and its annotations look like, then covers which models are in use and how well the best of them perform, how such models are usually trained, which model was chosen and why, and how it was trained and measured. It ends with where the model fails and how it could be improved.

- [Part 1: detection](/blog/face-detection-and-identification/) covers face detection in an image and the five landmarks marked on each face.
- [Part 2: identification](/blog/face-detection-and-identification-part-2/) covers face identification, which matches each detected face to a known person.
- [Part 3: expression](/blog/face-detection-and-identification-part-3/) covers expression classification into eight classes and explains why a facial expression is not the same as an emotion.

The code for the whole study is public on GitHub in [ekmungi/face-detection-classification](https://github.com/ekmungi/face-detection-classification).
