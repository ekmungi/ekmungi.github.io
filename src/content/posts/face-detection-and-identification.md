---
title: "Studying face detection, identification and expression classification, part 1: detection"
date: 2026-11-06
summary: "The first of three posts on a study of face detection, identification and expression classification. This one covers face detection: the data and its annotations, the models in use, how a small detector was chosen, trained and measured, and where it fails."
tags: ["computer vision", "face recognition", "machine learning", "PyTorch"]
project: face-detection-and-identification
draft: true
---

> **How this was built.** I did this study in collaboration with Claude Code. Claude Code found the relevant papers, prepared study material on them, wrote most of the code and ran the training, while I set the goals, discussed each paper and each design choice with it, and checked the results. The [overview post](/blog/learning-to-use-claude-code-as-a-research-partner/) describes why I did this study and how the work was shared.

I wanted to understand how face detection, face identification and facial expression classification work. In collaboration with Claude Code, I rebuilt a small version of each from published designs and trained the three networks, in order to learn how each one works, to identify the challenges that are common to it, and to find where it can be improved. In the longer term, I want these components to become building blocks for searching my own photo collection, for example to retrieve every photo in which a particular person appears.

This post is the first of three and covers face detection in an image. [Part 2](/blog/face-detection-and-identification-part-2/) covers face identification, which matches each detected face to a known person, and [part 3](/blog/face-detection-and-identification-part-3/) covers expression classification. Each part starts with the data and its annotations, then looks at the models in use, how the model for this study was chosen, trained and measured, and where it fails.

The code is public on GitHub in [ekmungi/face-detection-classification](https://github.com/ekmungi/face-detection-classification). Each code excerpt below links to the lines of the repository it is copied from.

## What a face detector has to do

A face detector receives an image and returns one detection for every face it finds. Each detection consists of three parts:

- a bounding box, the smallest rectangle aligned with the image axes that encloses the face;
- a confidence score between 0 and 1, which expresses how likely the detector considers it that the box contains a face;
- five facial landmarks, which are the pixel positions of the two eye centres, the tip of the nose and the two corners of the mouth.

The landmarks are needed by the next stage of the pipeline: part 2 uses them to rotate and scale each face into a standard position before the face is identified.

## The data and its annotations

Almost every face detection paper reports its results on WIDER FACE [[5]](#ref-5), a collection of 32,203 images with 393,703 labelled faces, taken at everyday events such as parades, demonstrations and group gatherings. Its authors divided the images at random into 40% for training, 10% for validation and 50% for testing, which gives 12,880 training images and 3,226 validation images. For this study, 12,236 of the training images, which contain 151,145 faces, were used for training, and the remaining 644 were held out to monitor the training and to choose the detector's score threshold. The results reported below come from the 3,226 validation images.

The official annotation file describes each face with one line of ten numbers. The first four give the bounding box as the pixel position $(x, y)$ of its top-left corner, its width $w$ and its height $h$. The other six are flags that describe the face: how blurred it is, whether its expression or its lighting is unusual, whether the box is invalid, how much of the face is hidden, and whether the head is turned to an unusual pose. The study's code reads this file to evaluate the detector, in [`det_data.py`, lines 145 to 165](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/det_data.py#L145-L165).

WIDER FACE itself contains no landmarks. The authors of RetinaFace [[6]](#ref-6) marked five landmarks by hand on the faces that were clear enough to annotate, 84,600 faces in the training images, and released them in a separate file, which is the one this study trains on. In that file, a line that starts with `#` names an image, and each following line describes one face of that image:

```text
# <event folder>/<image name>.jpg
x y w h   x1 y1 f1   x2 y2 f2   x3 y3 f3   x4 y4 f4   x5 y5 f5   s
```

The first four values are the box. Each of the five triples that follow gives a landmark's position and a flag, and the landmarks come in a fixed order: the eye on the image's left, the eye on the image's right, the nose tip, the mouth corner on the image's left and the mouth corner on the image's right. A landmark that was not marked is written as $-1$. About half of the training faces have landmarks, and the others have only a box. The figure below shows what one annotation holds.

<figure><a href="/images/posts/face-detection-and-identification-part1-annotations.jpg"><img src="/images/posts/face-detection-and-identification-part1-annotations.jpg" alt="A collage of four AI-generated portraits of different sizes on a blurred background. Each face has an orange box and five coloured, numbered points: 1 on the eye on the image's left, 2 on the eye on the image's right, 3 on the nose tip, 4 and 5 on the mouth corners. On the largest face, arrows mark the top-left corner as (x, y), the width as w and the height as h." loading="lazy"></a><figcaption>What one annotation holds, drawn on a collage of four AI-generated portraits, because this site shows no images of real people. Each face has a box, given by its top-left corner (x, y), its width w and its height h, and five landmarks in the order of the RetinaFace file. The boxes and landmarks shown here are the trained detector's own output, which stands in for the hand-made annotations of WIDER FACE.</figcaption></figure>

The code that reads the landmarks of one face, in [`det_data.py`, lines 74 to 81](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/det_data.py#L74-L81), turns every landmark marked as $-1$ into NaN ("not a number"), so that the training can recognise it as missing and leave it out of the landmark loss:

```python
points = np.full((5, 2), np.nan, dtype=np.float32)
if len(values) < 15:
    return points

triples = np.asarray(values[:15], dtype=np.float32).reshape(5, 3)
annotated = ~((triples[:, 0] == MISSING_LANDMARK) & (triples[:, 1] == MISSING_LANDMARK))
points[annotated] = triples[annotated, :2]
return points
```

One property of the data shapes everything that follows: most faces in WIDER FACE are small. In the hardest validation subset, described in the section on measurement, the median face is only 25 pixels tall, and only 434 of the 39,708 validation faces, about 1%, are taller than 300 pixels.

## The models in use

Face detection methods developed from sliding-window classifiers to cascades of small neural networks, then to detectors that find all faces in a single pass over the image. The single-pass detectors in use today fall into two groups. Anchor-based detectors place thousands of predefined boxes of fixed sizes and shapes, called anchors, at regular positions over the image, and they learn to classify each anchor as face or background and to adjust its position and size. Anchor-free detectors represent each face by a point and predict the box from that point.

- **RetinaFace** [[6]](#ref-6), 2019, is an anchor-based detector that predicts a box, a score and five landmarks for each anchor, on feature maps at several resolutions. It is the most widely used reference design, and its authors also released the landmark annotations described above.
- **TinaFace** [[10]](#ref-10), 2020, applies the design of a general object detector to faces, with a large ResNet-50 backbone. It is among the most accurate detectors at a single image scale, but it predicts no landmarks.
- **SCRFD** [[8]](#ref-8), 2021, searches for the network shape that gives the highest accuracy for a fixed amount of computation, and its smallest models have fewer than a million weights.
- **YuNet** [[7]](#ref-7) is a very small detector, whose released checkpoint has 75,856 weights, and it predicts boxes and five landmarks.
- **CenterFace** [[1]](#ref-1), 2019, is anchor-free. It follows CenterNet [[2]](#ref-2), a general object detector that represents every object by the centre point of its box, and it predicts boxes and five landmarks. This study follows CenterFace.

<figure><a href="/images/posts/face-detection-and-identification-fig-detection-history.png"><img src="/images/posts/face-detection-and-identification-fig-detection-history.png" alt="Five boxes from left to right: 2001, sliding window, Viola and Jones; 2016, CNN cascade, MTCNN; 2017 to 2019, single shot with anchors, S3FD and RetinaFace; 2019, anchor-free, CenterNet for objects and CenterFace for faces, highlighted as the design this project follows; since 2021, small and fast, SCRFD and YuNet. A note below says that TinaFace at one scale and MogFace with several scales both reach 0.930 AP on the WIDER FACE hard list." loading="lazy"></a><figcaption>Face detection methods developed from sliding-window classifiers to cascades of small neural networks, then to single-pass detectors with anchors, and then to anchor-free designs. The highlighted stage is the one this study follows.</figcaption></figure>

The state of the art on WIDER FACE is measured on three subsets of the validation images, called easy, medium and hard, which the section on measurement defines. The most accurate detectors reach an average precision above 0.95 on the easy and medium subsets and 0.93 on the hard subset, which adds small, blurred and partly hidden faces. The detectors built for speed reach about 0.89 on the easy subset and 0.81 to 0.82 on the hard subset with fewer than a million weights. The hard subset separates the detectors most clearly, and it is also where a small detector loses most against a large one.

## How the detector for this study was chosen

At the start of the study, I decided that every model would be trained within the study and that no network already trained on faces would be used. A backbone pretrained on ImageNet, a large collection of everyday photographs in 1,000 object categories, was allowed. This ruled out simply running YuNet's released checkpoint, and it meant that the detector had to be trained on WIDER FACE.

The CenterFace design suited the study for two reasons. It predicts the box and the five landmarks in one pass, and part 2 needs the landmarks to align each face. It also has no anchors, so no step is needed to decide which anchors each face is matched to, and the training targets, the loss and the conversion of outputs into boxes all stay short enough to read in full.

The network consists of three parts. The backbone is ResNet-18, a widely used 18-layer convolutional network, which converts the image into feature maps at four depths. The neck combines these maps into a single map with one cell for every 4 × 4 pixels of the image, so a 640 × 640-pixel input gives a grid of 160 × 160 cells. Four small heads then read the combined map and predict, for every cell, the probability that a face centre lies in that cell, the width and height of the face's box, a small correction to the centre's position, and the positions of the five landmarks. The detector has 11.5 million weights in total.

<figure><a href="/images/posts/face-detection-and-identification-fig-arch-detector.png"><img src="/images/posts/face-detection-and-identification-fig-arch-detector.png" alt="Diagram of the detector. A 640 by 640 image crop passes in turn through the four stages of a ResNet-18 backbone, at strides 4, 8, 16 and 32 with 64, 128, 256 and 512 channels. Every stage also feeds a new neck that merges them into one stride-4 map of 64 channels, 160 by 160, and that one map feeds four new heads: a heatmap with 1 map for face centres, size with 2 maps, offset with 2 maps and landmarks with 10 maps. A dashed box used only in training lists the losses: focal on the heatmap with weight 1.0, and L1 at face centres with weights 0.1 for size, 1.0 for offset and 0.1 for landmarks." loading="lazy"></a><figcaption>The detector consists of a ResNet-18 backbone, a neck that merges the backbone's four feature maps into one map at a quarter of the input resolution, and four prediction heads. The dashed box lists the loss functions used during training.</figcaption></figure>

The grid of face-centre probabilities is called the heatmap: it is a map of the image in which high values mark the locations of face centres and low values mark background. During training, the target heatmap holds a small bump around each true face centre, which falls from 1 at the centre cell to near 0 a few cells away, so that a prediction one cell off the centre counts as nearly right. Larger faces receive wider bumps.

<figure><a href="/images/posts/face-detection-and-identification-part1-heatmap.png"><img src="/images/posts/face-detection-and-identification-part1-heatmap.png" alt="Two charts. Left: a 160 by 160 heatmap with three orange face boxes of different sizes; inside each box a blue bump peaks at a black cross on the centre cell, and the largest face has the widest bump. Right: a bar chart of the target values along one row through the large face's centre, with a peak of 1.00 at the centre cell and values falling smoothly to near 0 about ten cells away on each side." loading="lazy"></a><figcaption>The heatmap target for a 640 × 640-pixel training image that contains three faces, computed with the project's own code. Each face produces a bump centred on the cell that contains the centre of its box, and the bump is wider for larger faces (left). Along a row of cells through a face centre, the target falls off smoothly from 1 instead of dropping directly to 0 (right).</figcaption></figure>

The backbone starts from the ImageNet weights that the PyTorch library torchvision provides, and the neck and heads start from random values. The published detectors differ on this point. CenterFace and RetinaFace start their backbones from ImageNet weights [[1]](#ref-1)[[6]](#ref-6), and the authors' code for TinaFace loads an ImageNet ResNet-50 [[11]](#ref-11). The SCRFD authors state that all their models are trained from scratch without any pretraining [[8]](#ref-8), and YuNet's training configuration loads no pretrained weights [[12]](#ref-12). Training from scratch can reach the same accuracy as starting from ImageNet weights, but it needs a longer training schedule [[13]](#ref-13). This study had a training budget of 40 minutes on one GPU, so starting from ImageNet weights was the better choice.

## Training strategies: data augmentation

Data augmentation applies random changes to each training image every time the image is used, so that the network sees a slightly different version of it in every epoch. The network then cannot rely on details such as the exact position, size or colour of a face, and it learns features that remain valid when those details change. Every change that moves or resizes the image moves and resizes its boxes and landmarks in the same way.

The study uses the recipe that RetinaFace describes, which applies four changes in turn:

1. A random square crop. The side of the square is one of five fractions of the image's shorter side, 0.3, 0.45, 0.6, 0.8 or 1.0, and the square must contain the centre of at least one face. Faces whose centres lie outside the crop are dropped. A small crop enlarges the faces it contains, so this step shows the network the same faces at several sizes.
2. A resize of the crop to 640 × 640 pixels.
3. A horizontal flip, with a probability of 0.5. After a flip, the eye on the image's left is the person's other eye, so the landmark labels are reordered to keep landmark 1 on the image's left.
4. Colour changes, with a probability of 0.5: a brightness change of up to 32 on the 0 to 255 pixel scale, a contrast factor between 0.5 and 1.5, a saturation factor between 0.5 and 1.5, and a hue shift of up to 18 degrees, each applied with a probability of 0.5.

<figure><a href="/images/posts/face-detection-and-identification-part1-augmentation.jpg"><img src="/images/posts/face-detection-and-identification-part1-augmentation.jpg" alt="Ten panels. Top row: the collage of four AI-generated faces with boxes and landmarks; a square crop of 0.3 of the shorter side resized to 640, in which one face fills much of the frame; a crop of 0.6 with two smaller faces; a crop of 1.0 with three faces; and the 0.3 crop flipped left to right, with the landmarks numbered 1 to 5. Bottom row: the 0.3 crop with brightness raised by 32, with contrast halved, with saturation multiplied by 1.5, with hue shifted by 18 degrees, and with one random draw of all colour changes." loading="lazy"></a><figcaption>The training augmentations, computed with the project's own crop, resize, flip and colour functions on the collage from the annotation figure. The crops (top) show the same faces at different sizes, and the boxes and landmarks follow every crop and flip. The colour changes (bottom) are shown one at a time at their largest setting, followed by one random draw of the combination used in training.</figcaption></figure>

The whole recipe takes nine lines, in [`det_data.py`, lines 335 to 343](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/det_data.py#L335-L343):

```python
image, boxes, landmarks = random_square_crop(image, boxes, landmarks, rng)
image, boxes, landmarks = resize_square(image, boxes, landmarks, self.size)

# The flip happens with probability 0.5. The colour changes follow with the probability set for them.
if rng.random() < 0.5:
    image, boxes, landmarks = hflip(image, boxes, landmarks)
if rng.random() < PHOTOMETRIC_PROBABILITY:
    image = photometric_distort(image, rng)
return image, boxes, landmarks
```

This recipe is the common one for face detection. The authors' code for TinaFace uses the same five crop sizes and the same four colour ranges [[11]](#ref-11), and SCRFD's baseline uses the same crop sizes [[8]](#ref-8). YuNet differs: its crops range from 0.5 to 1.5 times the shorter side, so that some crops extend past the image and shrink the faces, and it applies no colour changes [[12]](#ref-12).

The study did not measure how much each augmentation contributes, because that would need a separate training run without it. The published evidence comes from SCRFD, whose authors enlarged the crop range from up to 1.0 to up to 2.0 times the shorter side. Crops larger than the image shrink the faces, which produces more small faces of the kind the hard subset contains. On their network with a budget of 2.5 billion operations per image, this change raised the average precision from 0.919 to 0.932 on the easy subset, from 0.895 to 0.911 on the medium subset and from 0.673 to 0.745 on the hard subset [[8]](#ref-8). The papers on RetinaFace and TinaFace report no comparison with and without augmentation.

## What one training epoch does, and the loss

An epoch is one pass over all 12,236 training images in a random order. It runs in 382 steps of 32 images each, and every step does four things:

1. It loads 32 images, applies a fresh random augmentation to each, and computes the targets, which are the outputs that a perfect network would produce for those images.
2. It runs the network on the 32 images.
3. It computes the loss, a single number that measures how far the outputs are from the targets.
4. It lets the optimiser, AdamW, adjust every weight of the network slightly in the direction that reduces the loss.

The second and third steps are the body of the training step, in [`det_task.py`, lines 70 to 74](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/det_task.py#L70-L74):

```python
images, targets = batch
outputs = self.model(images.to(device, non_blocking=True).float().div_(255.0))
targets = {k: v.to(device, non_blocking=True) for k, v in targets.items()}
loss, stats = detection_loss(outputs, targets)
return loss, {k: v for k, v in stats.items() if k != "total"}
```

At the end of each epoch, the detector is evaluated on 300 of the held-out training images, and the weights of the best epoch so far are kept. Training ran for 21 epochs, 8,022 steps in total, and took 37 minutes on one NVIDIA A100 GPU. The learning rate, which sets the size of each adjustment, rose to $5 \times 10^{-4}$ during the first epoch and then fell along a cosine curve to almost zero. The best weights came from epoch 17, after which the held-out score stopped improving.

<figure><a href="/images/posts/face-detection-and-identification-part1-training-curve.png"><img src="/images/posts/face-detection-and-identification-part1-training-curve.png" alt="Two line charts against the epoch from 1 to 21. Left: average precision on 300 held-out training images rises from 0.25 after epoch 1 to about 0.50 by epoch 10 and levels off near 0.53, with the best value, 0.531 at epoch 17, marked in orange. Right: the learning rate at the end of each epoch falls along a smooth S-shaped curve from 5 times ten to the minus four to almost zero." loading="lazy"></a><figcaption>The training run epoch by epoch. The average precision on 300 held-out training images rose quickly in the first ten epochs and levelled off near 0.53 (left), while the learning rate fell along a cosine curve (right). The held-out score is lower than the validation results below, because during training the images are shrunk to 640 pixels and every face counts, down to the smallest.</figcaption></figure>

The heatmap needs a loss function that copes with a strong imbalance. A 640 × 640-pixel training image gives 25,600 heatmap cells, of which usually only a few contain a face centre. With the ordinary binary cross-entropy loss, the small losses of the many easy background cells would add up and outweigh the losses of the few cells that matter. The detector therefore uses the focal loss of CenterNet [[2]](#ref-2), which CornerNet [[3]](#ref-3) introduced as a variant of the focal loss of Lin and colleagues [[4]](#ref-4). With $p$ the predicted probability of a cell and $Y$ its target, the loss of a face-centre cell, whose target is exactly 1, is

$$
\ell_{\text{centre}} = -(1 - p)^{2} \log\,p
$$

and the loss of every other cell is

$$
\ell_{\text{other}} = -(1 - Y)^{4} \, p^{2} \log(1 - p)
$$

Without the extra factors, these would be the ordinary cross-entropy losses. The factor $(1 - p)^2$ reduces the loss of face centres that the network already finds with confidence. The factor $p^2$ reduces the loss of background cells that the network correctly scores as unlikely, which stops the roughly 25,000 easy background cells from outweighing the faces. The factor $(1 - Y)^4$ reduces the penalty for cells next to a face centre, whose targets are close to 1.

<figure><a href="/images/posts/face-detection-and-identification-part1-focal-loss.png"><img src="/images/posts/face-detection-and-identification-part1-focal-loss.png" alt="Two line charts of loss against predicted probability from 0 to 1. Left, at a face centre: dashed plain cross-entropy falls from high values to 0 at p equals 1; the orange focal curve lies below it and is close to 0 from about p equals 0.6 onwards. Right, at other cells: dashed plain cross-entropy rises towards p equals 1; the blue focal curve for a cell far from any face stays near 0 until about p equals 0.5 and then rises; the purple curve for target 0.5 stays near 0 almost everywhere; the orange curve for target 0.9 is flat at 0." loading="lazy"></a><figcaption>The focal loss of a single heatmap cell, plotted against the predicted probability p. At a face centre (left), the loss approaches zero once the prediction is confident, unlike plain cross-entropy. At other cells (right), the loss stays close to zero for background cells with low predictions and for cells next to a face centre.</figcaption></figure>

The implementation in [`det_model.py`, lines 382 to 392](https://github.com/ekmungi/face-detection-classification/blob/7ca631a1ab42607c1e9fb17a1ca6fe06f72fe00c/facekit/det_model.py#L382-L392) follows the two equations line by line, and it divides the sum by the number of face centres in the batch:

```python
# Turn the logits into probabilities and keep them away from 0 and 1, so that the logarithms stay finite.
pred = torch.sigmoid(logits.float()).clamp(1e-4, 1 - 1e-4)
target = target.float()

# Cells with a target of exactly 1 are face centres. All other cells count as negatives.
positive = target.eq(1).float()
negative = 1.0 - positive
pos_loss = torch.log(pred) * (1 - pred).pow(2) * positive
neg_loss = torch.log(1 - pred) * pred.pow(2) * (1 - target).pow(4) * negative
num_pos = positive.sum().clamp(min=1.0)
return -(pos_loss.sum() + neg_loss.sum()) / num_pos
```

The box size, the centre correction and the landmarks are compared with their targets only at the face-centre cells, using the L1 loss, which is the mean absolute difference between output and target. Landmarks that were not annotated are left out. The total loss is a weighted sum of the four parts, with the weights that CenterNet and CenterFace use:

$$
L = L_{\text{heat}} + 0.1 \, L_{\text{size}} + L_{\text{offset}} + 0.1 \, L_{\text{landmarks}}
$$

The published detectors solve the same two problems, separating faces from background and placing the box, with different losses:

| Detector | Face or background | Box | Landmarks |
|---|---|---|---|
| RetinaFace [[6]](#ref-6) | Cross-entropy on anchors, keeping three background anchors for every face anchor | Smooth L1 | A regression loss |
| TinaFace [[10]](#ref-10) | Focal loss | DIoU | None |
| SCRFD [[8]](#ref-8) | Generalised focal loss | DIoU | None in the paper |
| YuNet [[12]](#ref-12) | Binary cross-entropy | A loss based on IoU | Smooth L1 |
| CenterFace [[1]](#ref-1) | Focal loss on the heatmap | Smooth L1 | Smooth L1 |
| This study | Focal loss on the heatmap | L1 | L1 |

The heatmap focal loss suits face detection because it handles the imbalance between background and faces inside the loss itself. RetinaFace has to discard most background anchors to reach the same balance, and the anchor-based detectors that use a focal loss solve the problem in the same way as the heatmap does. For the box, however, the more recent detectors use losses based on IoU, the overlap measure defined in the next section, and DIoU adds a term for the distance between the two box centres. These losses train the network directly on the quantity that the evaluation measures, whereas the L1 loss treats errors in width and height separately from the overlap they cause. Replacing the L1 size loss with an IoU-based loss is therefore one candidate for improving this detector.

## How the detector is measured

Whether a detection matches a face is decided by the intersection over union (IoU) of the two boxes, which is the area they share divided by the area they cover together:

$$
\text{IoU}(A, B) = \frac{|A \cap B|}{|A \cup B|}
$$

For example, two 80 × 100-pixel boxes that are shifted 10 pixels apart horizontally share an area of 70 × 100 = 7,000 square pixels and together cover 9,000 square pixels, so their IoU is 0.78. On WIDER FACE, a detection counts as correct when its IoU with an annotated face is at least 0.5.

Two quantities follow from this rule. Precision is the fraction of the returned boxes that correspond to a real face, and recall is the fraction of the real faces that the detector finds. For example, if an image contains 8 faces and the detector returns 10 boxes, of which 7 are correct, the precision is 7/10 = 0.7 and the recall is 7/8 = 0.875. Lowering the score threshold usually increases recall but decreases precision. Varying the threshold over its full range traces a precision-recall curve, and the average precision (AP) is the area under this curve, so a perfect detector scores 1.

WIDER FACE reports AP on three nested subsets of the validation faces. The authors defined them by how often a simple method for proposing object locations, EdgeBox, found each face: the easy faces are those it found most often and the hard faces those it mostly missed [[5]](#ref-5). Each harder subset includes the easier ones, so the hard subset contains the faces of all three levels, including the small, blurred and partly hidden ones.

Two details of this study's evaluation differ from the official one. The evaluation code was written for the study and follows the official rules, but it is not the official tool, and every image whose longer side exceeded 1,280 pixels was shrunk before detection. For finding faces in new images, the detector also needs a score threshold, and 0.32 was chosen on the 644 held-out training images as the value that best balanced missed faces against false detections.

## Results

On the 3,226 validation images, the detector reached an AP of 0.857 on the easy subset, 0.845 on the medium subset and 0.753 on the hard subset.

| Detector | Weights | Easy | Medium | Hard |
|---|---|---|---|---|
| This study (ResNet-18) | 11.5 million | 0.857 | 0.845 | 0.753 |
| YuNet, released checkpoint [[7]](#ref-7) | 75,856 | 0.892 | 0.883 | 0.811 |
| SCRFD-0.5GF [[7]](#ref-7)[[8]](#ref-8) | 631,410 | 0.892 | 0.885 | 0.819 |
| RetinaFace with MobileNet-0.25 [[7]](#ref-7) | 426,608 | 0.907 | 0.883 | 0.742 |
| RetinaFace with ResNet-50 [[9]](#ref-9)[[8]](#ref-8) | 29.5 million | 0.955 | 0.940 | 0.844 |
| TinaFace, single scale [[10]](#ref-10)[[8]](#ref-8) | 38.0 million | 0.963 | 0.957 | 0.930 |

<figure><a href="/images/posts/face-detection-and-identification-fig-detector-size-accuracy.png"><img src="/images/posts/face-detection-and-identification-fig-detector-size-accuracy.png" alt="Two scatter charts of average precision on WIDER FACE validation against the number of weights in millions on a log scale. Left, the easy subset: SCRFD-2.5GF 0.938 and YOLOv5n-Face 0.936 tested at 640 pixels, YuNet 0.892 and SCRFD-0.5GF 0.892 tested at original size, and this project at 0.857 with about 11 million weights. Right, the hard subset: SCRFD-0.5GF 0.819, YuNet 0.811, YOLOv5n-Face 0.805, SCRFD-2.5GF 0.779 and this project at 0.753." loading="lazy"></a><figcaption>Average precision against the number of weights for small published detectors and for this study's detector, on the easy subset (left) and the hard subset (right). Filled points were tested at the original image size and open points at 640 pixels.</figcaption></figure>

The detector works and reaches the accuracy range of the small published detectors. On the hard subset it scores above RetinaFace with the small MobileNet-0.25 backbone, 0.753 against 0.742. YuNet and SCRFD-0.5GF score between 3.5 and 6.6 points higher on all three subsets with 18 to 150 times fewer weights, which shows how much can still be gained. Three differences explain part of the gap. The published detectors were trained for much longer than the 37 minutes of this study, their networks were designed specifically for faces, and they use the IoU-based box losses described above. The two differences in the evaluation code and image size may also play a part, although I expect both effects to be small and have not measured them.

## Where it fails: faces that fill the image

The largest weakness appeared outside WIDER FACE. Part 3 of this study uses close-up portraits in which the face fills most of the image. When these portraits were shrunk to 640 pixels, the detector found no face in 2,196 of the 4,467 images, almost half of them. On a separate set of 204 frontal photographs that show the head and shoulders, the same detector found every face.

The likely cause lies in the training data. Only about 1% of the faces in WIDER FACE are taller than 300 pixels, so the detector rarely saw a face that filled most of the image, and rarely saw a face with little background around it. To test this explanation, Claude Code ran the detector on 60 portraits from the same collection, first as they are and then with a grey border on every side, half as wide as the portrait, which makes the face cover about half of the image's width. The detector found a face in 18 of the 60 portraits as they are, and in all 60 once the border was added.

<figure><a href="/images/posts/face-detection-and-identification-part1-border-check.jpg"><img src="/images/posts/face-detection-and-identification-part1-border-check.jpg" alt="Six panels in two rows. Top row: three AI-generated close-up portraits, an older man smiling, a younger man frowning and an older woman, each labelled no face found. Bottom row: the same three portraits shrunk inside a wide grey border, each with an orange box and five landmarks, labelled found, with scores 0.66, 0.80 and 0.51." loading="lazy"></a><figcaption>Three AI-generated close-up portraits that the detector missed (top), and the same portraits with a grey border half as wide as the portrait on every side (bottom), in which the detector finds each face. In a sample of 60 portraits, the detector found a face in 18 without the border and in all 60 with it.</figcaption></figure>

This failure matters for the goal of the study, because a personal photo collection contains many close-ups, and a face that the detector misses can never be identified in part 2. It is also easy to overlook, because the benchmark scores do not show it: WIDER FACE contains too few large faces to penalise the detector for missing them. The general lesson is to compare the face sizes in the training data with those in the images the detector will actually see.

Two kinds of change would address it. The first works at the time of detection: the image is also searched after a border has been added, or a shrunk copy of the image is searched as well, which is a form of the multi-scale testing that some published detectors use to raise their accuracy. The check with 60 portraits suggests that this alone would recover most of the missed faces, although it roughly doubles the detection time. The second works during training: crops that enlarge some faces until they fill the input would show the network large faces as often as small ones. This is the reverse of SCRFD's change, which enlarged the crops to produce more small faces.

[Part 2](/blog/face-detection-and-identification-part-2/) continues from here. It uses the five landmarks to align each detected face to a standard position, and it then converts the aligned face into a vector of numbers, called an embedding, that distinguishes one person from another.

## References

1. <span id="ref-1"></span>Xu, Yan, Sun, Yang and Luo. "CenterFace: Joint Face Detection and Alignment Using Face as Point." ArXiv, 2019. <https://arxiv.org/abs/1911.03599>
2. <span id="ref-2"></span>Zhou, Wang and Krähenbühl. "Objects as Points." ArXiv, 2019. <https://arxiv.org/abs/1904.07850>
3. <span id="ref-3"></span>Law and Deng. "CornerNet: Detecting Objects as Paired Keypoints." ECCV 2018. <https://arxiv.org/abs/1808.01244>
4. <span id="ref-4"></span>Lin, Goyal, Girshick, He and Dollár. "Focal Loss for Dense Object Detection." ICCV 2017. <https://arxiv.org/abs/1708.02002>
5. <span id="ref-5"></span>Yang, Luo, Loy and Tang. "WIDER FACE: A Face Detection Benchmark." CVPR 2016 (arXiv 2015). <https://arxiv.org/abs/1511.06523>
6. <span id="ref-6"></span>Deng, Guo, Zhou, Yu, Kotsia and Zafeiriou. "RetinaFace: Single-Shot Multi-Level Face Localisation in the Wild." CVPR 2020 (arXiv 2019). <https://arxiv.org/abs/1905.00641>
7. <span id="ref-7"></span>Yu and others. "libfacedetection.train README: YuNet results and the comparison with SCRFD and RetinaFace at original image size (commit 0047ac2)." GitHub. <https://github.com/ShiqiYu/libfacedetection.train/blob/0047ac24afb1a50a0c6105001c89d1b5b805dbf1/README.md>
8. <span id="ref-8"></span>Guo, Deng, Lattas and Zafeiriou. "Sample and Computation Redistribution for Efficient Face Detection (SCRFD)." ICLR 2022 (arXiv 2021). <https://arxiv.org/abs/2105.04714>
9. <span id="ref-9"></span>biubug6. "Pytorch_Retinaface: README results on WIDER FACE validation." GitHub. <https://github.com/biubug6/Pytorch_Retinaface>
10. <span id="ref-10"></span>Zhu, Cai, Zhang, Wang and Xiong. "TinaFace: Strong but Simple Baseline for Face Detection." ArXiv, 2020. <https://arxiv.org/abs/2011.13183>
11. <span id="ref-11"></span>Media-Smart. "vedadet: TinaFace training configuration (commit 54731b9)." GitHub. <https://github.com/Media-Smart/vedadet/blob/54731b9abdc3ca5dcbd9c95fb8abc8f76bad6227/configs/trainval/tinaface/tinaface_r50_fpn_gn_dcn.py>
12. <span id="ref-12"></span>Yu and others. "libfacedetection.train: YuNet training configuration yunet_n.py (commit 0047ac2)." GitHub. <https://github.com/ShiqiYu/libfacedetection.train/blob/0047ac24afb1a50a0c6105001c89d1b5b805dbf1/configs/yunet_n.py>
13. <span id="ref-13"></span>He, Girshick and Dollár. "Rethinking ImageNet Pre-training." ICCV 2019 (arXiv 2018). <https://arxiv.org/abs/1811.08883>
