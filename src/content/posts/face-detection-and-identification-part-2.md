---
title: "Studying face detection, identification and expression classification, part 2: identification"
date: 2026-11-06
summary: "The second of three posts on rebuilding face detection, identification and expression classification from published designs. This one explains alignment, face embeddings and the CosFace loss, how a gallery names people, and why thresholds learned on synthetic faces failed on real ones."
tags: ["computer vision", "face recognition", "machine learning", "PyTorch"]
project: face-detection-and-identification
draft: true
---

> **How this was built.** I did this study in collaboration with Claude Code. Claude Code found the relevant papers, prepared study material on them, wrote most of the code and ran the training, while I set the goals, discussed each paper and each design choice with it, and checked the results. The [overview post](/blog/learning-to-use-claude-code-as-a-research-partner/) describes why I did this study and how the work was shared.

This is the second of three posts on rebuilding face detection, identification and expression classification from published designs. [Part 1](/blog/face-detection-and-identification/) explained how the detector finds each face and its five landmarks. This part takes those faces and works out who they belong to. For my goal of searching my own photo collection by person, this is the step that matters most.

The code is public on GitHub in [ekmungi/face-detection-classification](https://github.com/ekmungi/face-detection-classification). Each code excerpt below links to the lines it comes from.

## Two questions

Face recognition answers one of two questions.

- **Verification** asks whether two photos show the same person. It compares one face with one other face, so it is also called 1:1.
- **Identification** asks which of the people I have enrolled a face belongs to. It compares one face with $N$ people, so it is also called 1:N. In a photo collection most faces belong to people who are not enrolled. The system must therefore be able to answer "unknown", and this is called open-set identification.

Both questions rest on the same two steps. Alignment puts every face in a standard position. A network then turns the aligned face into a list of numbers that can be compared.

## Step 1: alignment

Faces in photos are tilted, turned and of every size. Alignment moves each face so that its five landmarks land on fixed positions in a small square crop, called the template. After alignment, the eyes, nose and mouth sit in the same places in every crop, and the recognition network does not have to cope with pose and scale.

<figure><img src="/images/posts/face-detection-and-identification-fig-alignment.jpg" alt="Three panels of the same AI-generated portrait of a laughing man with greying hair against a pink background. Left: the full portrait with a green box around the face and five circles on the eyes, nose tip and mouth corners. Middle: the 112-pixel identity crop, upright and centred, with small crosses at the template positions. Right: the 224-pixel expression crop with the same layout." loading="lazy"><figcaption>Alignment starts from the detector's box and five landmarks (left) and moves the landmarks onto a fixed template, here for a 112-pixel identity crop (middle) and a 224-pixel expression crop (right). Synthetic portrait from <a href="https://huggingface.co/datasets/laion/emonet-face-binary">EmoNet-Face</a> (Schuhmann and others, LAION, 2025), licensed <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, cropped and aligned.</figcaption></figure>

The template is the five-point layout that ArcFace [[1]](#ref-1) and the InsightFace project [[2]](#ref-2) use for 112-pixel crops. In [`align.py`, lines 15 to 26](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/align.py#L15-L26) it is a small table of pixel positions:

```python
# The landmark positions in a 112 x 112 crop, in pixels. The rows are the image-left eye, the image-right eye, the nose,
# the image-left mouth corner and the image-right mouth corner.
ARCFACE_TEMPLATE_112 = np.array(
    [
        [38.2946, 51.6963],
        [73.5318, 51.5014],
        [56.0252, 71.7366],
        [41.5493, 92.3655],
        [70.7299, 92.2041],
    ],
    dtype=np.float32,
)
```

The move is a similarity transform: a rotation $R$, one scale factor $s$ for both directions and a shift $\mathbf{t}$. It keeps the shape of the face and only changes its pose and size. A landmark at position $\mathbf{x}$ ends up at

$$
\mathbf{x}' = s R \mathbf{x} + \mathbf{t}
$$

Five landmarks give ten equations for four unknowns (the angle, the scale and the two parts of the shift), so no transform fits all five points exactly. The code takes the transform that brings the five landmarks closest to the template, in the sense of the smallest total squared distance:

$$
\min_{s, R, \mathbf{t}} \sum_{i=1}^{5} \|\mathbf{y}_i - (s R \mathbf{x}_i + \mathbf{t})\|^2
$$

Here $\mathbf{x}_i$ are the detected landmarks and $\mathbf{y}_i$ the template positions. Umeyama's method [[3]](#ref-3) solves this directly, without any search, and every landmark counts equally in the fit. OpenCV cuts the crop in one step, in [`align.py`, lines 88 to 89](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/align.py#L88-L89):

```python
matrix = estimate_transform(landmarks, size)
return cv2.warpAffine(image, matrix, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
```

## Step 2: turning a face into numbers

The recognition network does not name anyone. It turns each aligned 112-pixel crop into an embedding: a list of 512 numbers that stands for the face. The embedding is scaled to length 1, so only its direction counts.

Two embeddings are compared by the cosine of the angle between them. For vectors of length 1, the cosine is simply the sum of the products of their matching numbers:

$$
\cos\theta = \mathbf{a} \cdot \mathbf{b} = \sum_{k=1}^{512} a_k b_k
$$

A cosine of 1 means the two vectors point the same way. A cosine of 0 means they are unrelated. A tiny example with two numbers instead of 512: $(0.6, 0.8)$ and $(0.8, 0.6)$ give $0.48 + 0.48 = 0.96$, nearly the same direction, while $(0.6, 0.8)$ and $(0.8, -0.6)$ give 0.

Training aims for embeddings in which photos of one person point in nearly the same direction, and photos of different people point in clearly different directions. A person never has to appear in training to be recognised later, so one network serves any number of people.

The network is an IResNet-50, the residual design that InsightFace uses, trained from random weights. A residual block adds its input to its output, which lets a network of 50 layers train well.

<figure><a href="/images/posts/face-detection-and-identification-fig-arch-identity.png"><img src="/images/posts/face-detection-and-identification-fig-arch-identity.png" alt="Diagram of the identity network. A 112 by 112 aligned crop passes through IResNet-50, listed as a stem and four stages of 3, 4, 14 and 3 blocks with 64, 128, 256 and 512 channels, then an output stage that maps 25,088 numbers to 512. At inference the crop's mirror also passes through, and the two embeddings are added and scaled to length 1. A dashed CosFace layer with 3,600 identity vectors, used only in training, takes the embedding of the single crop." loading="lazy"></a><figcaption>The identity network turns each aligned crop into 512 numbers. The dashed CosFace layer holds one vector per training identity. It exists only during training and is thrown away afterwards.</figcaption></figure>

When the network is used, each crop goes through it twice, once as it is and once mirrored. The two embeddings are added and the sum is scaled to length 1. This is a usual step in face recognition when a network is used. In [`tasks.py`, lines 60 to 63](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/tasks.py#L60-L63):

```python
e = embedder(x).float()
if flip:
    e = e + embedder(torch.flip(x, dims=[3])).float()
outputs.append(F.normalize(e, dim=1).cpu())
```

## The loss: CosFace

The network learns its embeddings through a classification task. During training, each of the 3,600 training identities gets its own learned vector of 512 numbers, called a class centre. For each training face, the network computes the cosine between the face's embedding and every class centre. Training then pushes each face towards its own centre and away from all the others.

A plain classifier would only need the face to be a little closer to its own centre than to any other. CosFace [[4]](#ref-4) makes the task harder on purpose. It subtracts a margin $m$ from the cosine to the face's own identity $y$, and multiplies every cosine by a scale $s$. That gives one score per identity:

$$
z_y = s(\cos\theta_y - m) \qquad z_j = s \cos\theta_j \;\text{ for every other identity } j
$$

The loss is the usual softmax cross-entropy over these scores:

$$
L = -\log \frac{e^{z_y}}{\sum_k e^{z_k}}
$$

Here $\theta_y$ is the angle between the face and its own identity's centre, $\theta_j$ the angle to another identity's centre, $m = 0.35$ the margin and $s = 64$ the scale. The fraction is the probability that the network gives to the right identity, and the loss is small only when that probability is close to 1.

The margin means a face must beat every other identity by 0.35 in cosine before the loss stops pushing. Take a face with a cosine of 0.70 to its own centre and 0.50 to the nearest other one, and suppose for simplicity that only these two identities exist.

- Without the margin, the right identity already wins by 0.20. Multiplied by the scale of 64, that is a lead of 12.8, and the loss is almost 0.
- With the margin, the right identity's score drops to $0.70 - 0.35 = 0.35$, below the other's 0.50. The loss is 9.6, and training keeps pulling the face towards its own centre.
- Once the cosine to its own centre reaches 0.90, the face wins by 0.40, more than the margin, and the loss falls to 0.04.

The scale $s$ is needed because cosines lie between −1 and 1. Without it, the softmax could never become confident, and the loss would never get close to 0.

<figure><a href="/images/posts/face-detection-and-identification-part2-cosface-margin.png"><img src="/images/posts/face-detection-and-identification-part2-cosface-margin.png" alt="Two quarter circles side by side, each with an orange arrow for the centre of person A along the bottom and a blue arrow for the centre of person B pointing up, and dots for faces of each person along the arc. Left, plain softmax: a dashed line at 45 degrees splits the quarter into an orange half and a blue half. Right, CosFace with margin 0.35: the orange region covers only the first 30.7 degrees and the blue region the last 30.7 degrees, with a grey gap between them labelled as the region where neither identity wins; two orange faces lie in the gap." loading="lazy"></a><figcaption>Two identities whose centres are 90 degrees apart. With a plain softmax (left), a face only has to be on the right side of the halfway line. With the CosFace margin (right), it must lie within about 31 degrees of its own centre, which leaves a gap where neither identity wins. Training pushes the faces out of the gap, so each person's photos end up tightly grouped.</figcaption></figure>

The code is short. In [`identity.py`, lines 205 to 211](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/identity.py#L205-L211), the margin is subtracted from each face's true-identity cosine, and all cosines are multiplied by the scale. The standard cross-entropy function then turns these scores into the loss.

```python
def forward(self, embeddings: torch.Tensor, labels: torch.Tensor) -> torch.Tensor:
    """Returns scaled logits [B, num_classes] with the margin subtracted from each row's true class."""
    cosine = self.cosine(embeddings)
    rows = torch.arange(cosine.shape[0], device=cosine.device)
    logits = cosine.clone()
    logits[rows, labels] = cosine[rows, labels] - self.margin
    return logits * self.scale
```

CosFace is one of several margin losses. They differ mainly in where the margin goes.

| Loss | Year | How it separates people |
|---|---|---|
| FaceNet [[5]](#ref-5) | 2015 | A triplet loss pulls two photos of one person together and pushes a photo of someone else away. |
| SphereFace [[6]](#ref-6) | 2017 | The angle to the true identity is multiplied by a margin factor. |
| CosFace [[4]](#ref-4) | 2018 | A fixed margin is subtracted from the cosine to the true identity. |
| ArcFace [[1]](#ref-1) | 2019 | A fixed margin is added to the angle itself. |
| MagFace [[7]](#ref-7) | 2021 | The margin grows with the length of the embedding, used as a measure of image quality. |
| AdaFace [[8]](#ref-8) | 2022 | The margin adapts to image quality. |

I used CosFace with the authors' own setting of $s = 64$ and $m = 0.35$, because it trained more reliably than ArcFace in a short run from random weights.

## Training on faces of people who do not exist

The identity network learned only from DigiFace-1M [[9]](#ref-9), a set of synthetic faces from Microsoft. Its faces are rendered from a 3D face model, which the authors built from head scans of 511 people who gave their consent. No real person appears in it. Each synthetic person is rendered many times with different poses, expressions, lighting, accessories and backgrounds.

<figure><img src="/images/posts/face-detection-and-identification-fig-digiface-samples.jpg" alt="Grid of 24 computer-rendered faces in three rows. Each row shows one synthetic person eight times, with different head angles, lighting and backgrounds." loading="lazy"><figcaption>Three synthetic people from DigiFace-1M, eight images each. Synthetic faces from DigiFace-1M (Microsoft), shown as a small sample under the Microsoft Research Use of Data Agreement v1.0, non-commercial research only.</figcaption></figure>

I used 3,600 synthetic people for training, 400 for choosing settings and 500 for the final test, with 72 images each. No person appears in more than one of these groups. Each training image was changed at random in colour, sharpness and resolution, following the DigiFace authors' finding that strong changes help a network trained on rendered faces work on real ones. Training used stochastic gradient descent with momentum, batches of 256 faces and a learning rate of 0.05, and took about 50 minutes on one GPU.

Synthetic training data has a cost. In the comparison below, a network trained on DigiFace scores lowest of the sets shown on five real-face benchmarks. Newer sets made with image generators come much closer to real web photos.

<figure><img src="/images/posts/face-detection-and-identification-fig-training-sets.png" alt="Horizontal dot chart of average benchmark accuracy in percent. Real web photos: WebFace4M 97.23 and CASIA-WebFace 94.79. Synthetic faces: VFace10K 93.89, HSFace10K 92.00, DCFace 89.56 and DigiFace-1M, labelled as the source I used, 83.45." loading="lazy"><figcaption>Average accuracy on five real-face benchmarks for an identity network trained on each set, as reported in the Vec2Face+ paper <a href="#ref-10">[10]</a>. DigiFace-1M, the set I used, scores lowest.</figcaption></figure>

## How it is measured: TAR at FAR

A threshold turns a cosine into a yes or no: two faces count as the same person when their cosine is at or above it. Two error rates describe how a threshold behaves.

- The **false accept rate** (FAR) is the share of different-person pairs that wrongly pass.
- The **true accept rate** (TAR) is the share of same-person pairs that correctly pass.

The usual score fixes the FAR and reports the TAR. Suppose I have 10,000 pairs of different people and 1,000 pairs of photos of the same person. I raise the threshold until only 10 of the 10,000 different-person pairs pass, which is a FAR of 1 in 1,000. If 920 of the 1,000 same-person pairs still pass at that threshold, the TAR at a FAR of 1 in 1,000 is 0.92.

## Results on synthetic faces

On the 500 synthetic test people, never seen in training, the network reached a TAR of 0.920 at a FAR of 1 in 1,000. When each person was enrolled with one photo and searched with another, the best match was the right person 93.8% of the time.

<figure><img src="/images/posts/face-detection-and-identification-fig-identity-matches.jpg" alt="Four rows of six computer-rendered faces. The first face in each row is the probe and the next five are the closest gallery faces with similarity scores. In every row the closest match is the same synthetic person, with green scores between about 0.4 and 0.7, and the other four are different people with red scores of about 0.3 to 0.4." loading="lazy"><figcaption>Each row starts with a search photo of a synthetic person the network never saw, followed by the five most similar enrolled photos with their cosine. Green marks the same person and red someone else. Synthetic faces from DigiFace-1M (Microsoft), shown under the Microsoft Research Use of Data Agreement v1.0, non-commercial research only.</figcaption></figure>

These numbers use DigiFace's own ready-made crops. I then took 3,000 of the test images and ran them through my detector and my alignment instead. The detector found a face in 2,977 of them. On those images the TAR was 0.938 with DigiFace's crops and only 0.793 with mine. The network never trained on crops made by my own alignment, and the two kinds of crop differ slightly. Training on my own crops is the obvious fix.

## The gallery: putting names to faces

To name people, the pipeline keeps a gallery: one reference embedding, the template, for each enrolled person. To enrol someone, I embed a few of their photos, average the embeddings and scale the average back to length 1:

$$
\mathbf{g} = \frac{\sum_i \mathbf{e}_i}{\|\sum_i \mathbf{e}_i\|}
$$

Naming a new face means computing its cosine with every template and taking the best match. If that cosine reaches the gallery threshold, the face gets the name, and otherwise it is unknown. In [`gallery.py`, lines 71 to 76](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/gallery.py#L71-L76):

```python
sims = self.scores(embedding)
if sims.size == 0:
    return None, 0.0
best = int(np.argmax(sims))
score = float(sims[best])
return (self.names[best] if score >= self.threshold else None), score
```

The gallery file holds embeddings of the people I enrol, so it stays on my computer and never goes into the repository.

A gallery names strangers more often as it grows. A stranger gets a name if any one of the $N$ comparisons clears the threshold. If each comparison passes wrongly with probability FAR, the chance of a false name is about

$$
P(\text{stranger named}) \approx 1 - (1 - \text{FAR})^{N}
$$

At a FAR of 1 in 1,000 that is about 5% for 51 enrolled people and 63% for 1,000. For this reason NIST sets gallery thresholds by how often searches for people who are not enrolled return any name at all [[14]](#ref-14). I set my gallery threshold the same way, on the 400 validation people: 0.5215 named 1% of strangers in a gallery of 200 synthetic people. On the synthetic test people it named 1.24% of strangers in a gallery of 250.

<figure><img src="/images/posts/face-detection-and-identification-fig-gallery-false-names.png" alt="Line chart with people enrolled on a log axis from 1 to 1,000 and strangers wrongly named in percent. At one false accept in 1,000 per comparison the share reaches 9.5% at 100 people and about 63% at 1,000. At one in 10,000 it reaches about 9.5% at 1,000 people, and at one in 100,000 about 1%." loading="lazy"><figcaption>The share of strangers who get a wrong name grows with the number of people enrolled. Each line is one false accept rate per comparison, and the calculation assumes the comparisons are independent.</figcaption></figure>

## Where it fails: real faces

To test on real people, I used the Face Research Lab London Set [[11]](#ref-11): front-facing photos of 102 adults, each photographed once with a neutral face and once smiling, published under CC BY 4.0. It was used only for testing, and no image from it appears here.

The network still put people in the right order. When the neutral photo was enrolled and the smiling photo searched, the best match was the right person 86% of the time. The thresholds, however, failed completely. At the gallery threshold of 0.5215, with 51 people enrolled and the other 51 as strangers, 98% of the strangers got a name.

<figure><img src="/images/posts/face-detection-and-identification-fig-score-distributions.png" alt="Two stacked histograms of cosine similarity with a dashed line at the gallery threshold of 0.52. Top, synthetic faces: different-person scores centre on 0.00 and same-person scores near 0.72, well apart. Bottom, real faces: different-person scores centre on 0.46 and overlap the same-person scores, which centre near 0.82." loading="lazy"><figcaption>Cosines between pairs of faces. On synthetic faces (top), different people score about 0.00 and the same person about 0.72. On real faces (bottom), every score moves up: different people score 0.46 on average, and many of them clear the gallery threshold of 0.52. Real-face scores from the London Set (DeBruine and Jones, 2017), CC BY 4.0; no images from it are shown.</figcaption></figure>

The histograms show what went wrong. On real faces, even two different people score 0.46 on average, against 0.00 on synthetic faces. The spread is similar, but the whole cloud has moved. A simple model explains it. Suppose every real embedding contains the same shared part $\mathbf{c}$ plus a part $\mathbf{u}_i$ that belongs to the person:

$$
\mathbf{e}_i = \mathbf{c} + \mathbf{u}_i
$$

For two different people the personal parts are unrelated, so their cosine is about $\|\mathbf{c}\|^2$, the shared part's contribution. The average of all the London embeddings has a length of 0.679, and $0.679^2 = 0.461$, almost exactly the 0.456 that different people scored on average. Real photos seem to share a direction that rendered faces never taught the network to ignore. When I subtracted the mean London embedding, the different-person average fell to −0.008. Removing a shared mean vector is a known correction in other kinds of embedding [[13]](#ref-13). Because I took that mean from the test photos themselves, this is a diagnosis, not a fix. A recent study of border-control systems found the same pattern: thresholds set on synthetic faces did not transfer reliably to real photos in uncontrolled conditions [[12]](#ref-12).

Two smaller problems sit in my alignment step. First, the crops are about 10 to 15% too tight for the network. Second, alignment shrinks a large photo to 112 pixels in one step, and fine detail then turns into false patterns, an effect called aliasing [[15]](#ref-15). Averaging pixel areas before the warp avoids it.

<figure><img src="/images/posts/face-detection-and-identification-fig-aliasing.jpg" alt="Six panels in two rows. Top row: a black-and-white ring test pattern at full size, the same pattern shrunk ten times in one warp showing a grid of false rings, and the pattern shrunk with area averaging first showing an almost even grey. Bottom row: the aligned portrait of a laughing man for reference and two 112-pixel crops made by the two methods, which look almost the same." loading="lazy"><figcaption>A fine ring pattern makes aliasing visible. Shrinking it ten times in one warp, as the trained pipeline does, creates false rings, while averaging pixel areas first gives the correct even grey. The face crops below show the same two methods on an AI-generated portrait from <a href="https://huggingface.co/datasets/laion/emonet-face-binary">EmoNet-Face</a> (Schuhmann and others, LAION, 2025), licensed <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, cropped and aligned.</figcaption></figure>

I tried both fixes on the London photos. Together they raised the TAR at a FAR of 1 in 1,000 from 0.716 to 0.843. The crop scale was tuned on the same photos, so these numbers are diagnostics and must be confirmed on other data.

| Change | TAR at FAR 1 in 1,000 |
|---|---|
| None, the pipeline as trained | 0.716 |
| Pixel areas averaged before the warp | 0.755 |
| Both changes: area averaging and a looser crop | 0.843 |

## What I would do next

For my photo collection, this part matters most, so it is where the next work goes.

1. Set the gallery threshold on real faces that are not test photos, after removing their mean embedding.
2. Loosen the crop and average pixel areas before the warp, then confirm both on new photos.
3. Retrain the network on crops made by my own detector and alignment, with more synthetic people.
4. Test on harder real photos than the London set, which holds only front-facing studio portraits.

[Part 3](/blog/face-detection-and-identification-part-3/) covers expression, the third network in the pipeline.

## References

1. <span id="ref-1"></span>Deng, Guo, Xue and Zafeiriou. "ArcFace: Additive Angular Margin Loss for Deep Face Recognition." CVPR 2019. <https://arxiv.org/abs/1801.07698>
2. <span id="ref-2"></span>InsightFace project. "face_align.py: the ArcFace five-point template and norm_crop." GitHub. <https://github.com/deepinsight/insightface/blob/master/python-package/insightface/utils/face_align.py>
3. <span id="ref-3"></span>Umeyama. "Least-Squares Estimation of Transformation Parameters Between Two Point Patterns." IEEE Transactions on Pattern Analysis and Machine Intelligence, 1991. <https://doi.org/10.1109/34.88573>
4. <span id="ref-4"></span>Wang, Wang, Zhou, Ji, Gong, Zhou, Li and Liu. "CosFace: Large Margin Cosine Loss for Deep Face Recognition." CVPR 2018. <https://arxiv.org/abs/1801.09414>
5. <span id="ref-5"></span>Schroff, Kalenichenko and Philbin. "FaceNet: A Unified Embedding for Face Recognition and Clustering." CVPR 2015. <https://arxiv.org/abs/1503.03832>
6. <span id="ref-6"></span>Liu, Wen, Yu, Li, Raj and Song. "SphereFace: Deep Hypersphere Embedding for Face Recognition." CVPR 2017. <https://arxiv.org/abs/1704.08063>
7. <span id="ref-7"></span>Meng, Zhao, Huang and Zhou. "MagFace: A Universal Representation for Face Recognition and Quality Assessment." CVPR 2021. <https://arxiv.org/abs/2103.06627>
8. <span id="ref-8"></span>Kim, Jain and Liu. "AdaFace: Quality Adaptive Margin for Face Recognition." CVPR 2022. <https://arxiv.org/abs/2204.00964>
9. <span id="ref-9"></span>Bae, de La Gorce, Baltrušaitis and others. "DigiFace-1M: 1 Million Digital Face Images for Face Recognition." WACV 2023. <https://arxiv.org/abs/2210.02579>
10. <span id="ref-10"></span>Wu, Singh, Tian, Zheng and Bowyer. "Vec2Face+ for Face Dataset Generation." ArXiv preprint, 2025. <https://arxiv.org/abs/2507.17192>
11. <span id="ref-11"></span>DeBruine and Jones. "Face Research Lab London Set." Figshare, first published 2017; version 5, 2021, CC BY 4.0. <https://doi.org/10.6084/m9.figshare.5047666.v5>
12. <span id="ref-12"></span>Apila. "On the Use of Synthetic Data for Threshold Calibration in Face Recognition: Performance and Security Implications for Border Control Systems." IJCB 2026 (arXiv, July 2026). <https://arxiv.org/abs/2607.25990>
13. <span id="ref-13"></span>Mu, Bhat and Viswanath. "All-but-the-Top: Simple and Effective Postprocessing for Word Representations." ArXiv, 2017. <https://arxiv.org/abs/1702.01417>
14. <span id="ref-14"></span>NIST. "Face Recognition Technology Evaluation (FRTE) 1:N Identification." Results updated 5 October 2026. <https://pages.nist.gov/frvt/html/frvt1N.html>
15. <span id="ref-15"></span>Parmar, Zhang and Zhu. "On Aliased Resizing and Surprising Subtleties in GAN Evaluation." CVPR 2022 (arXiv 2021). <https://arxiv.org/abs/2104.11222>
