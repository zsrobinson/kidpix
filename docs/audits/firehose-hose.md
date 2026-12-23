# The large firehose

Pressing the vacuum plays script 3900: eleven 453×493 poses, 100 ms each, of the tank with its hose thrashing and spraying across the page. They were imported long ago and left off because the executable does not settle where they are drawn.

## Position

The artwork settles it. Each pose contains the tank, and the studio shows the same tank at rest. Comparing the opaque tank pixels of eight poses (1, 4, 5, 7, 8, 9, 10 and 11) with a 1024×768 studio capture, over every offset from x 500–599 and y 20–109, gives the same best match each time: **x 554, y 67**. Moving one pixel sideways raises the mean difference and cuts the number of matching pixels by about half or more.

| Pose | Matching pixels at 554, 67 | Next best offset |
| --- | --- | --- |
| 1 | 2367 of 6311 | 1207 |
| 5 | 2444 of 6225 | 1026 |
| 8 | 3524 of 6172 | 1423 |
| 11 | 2792 of 6211 | 1114 |

The rest differ because the resting hose crosses the tank and the two renders are dithered differently. y 67 is also the top of the page.

## Lifetime

The executable replaces the resting button before it starts the page wash and does not remove the hose when its poses run out. The browser holds the last pose until the wash ends, about 0.4 s later, then shows the resting tank. When exactly the original removes it is not known.

The hose is hidden immediately if the wash is cancelled. If its images fail to load, the page still washes.
