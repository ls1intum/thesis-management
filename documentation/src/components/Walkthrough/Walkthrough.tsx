import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './Walkthrough.module.css';

/**
 * A video from static/videos. The videos are recorded with the scripts in client/walkthroughs.
 * They have no sound, the captions are part of the picture. The text of the guide has to describe
 * the same steps, for everybody who cannot watch the video.
 */
const Walkthrough = ({
  name,
  title,
}: {
  /** File name without extension. */
  name: string;
  title: string;
}): React.ReactElement => {
  const file = useBaseUrl(`/videos/${name}`);

  return (
    <figure className={styles.walkthrough}>
      <video
        controls
        muted
        playsInline
        preload="none"
        poster={`${file}.jpg`}
        aria-label={title}
      >
        <source src={`${file}.mp4`} type="video/mp4" />
      </video>
      <figcaption>{title}</figcaption>
    </figure>
  );
};

export default Walkthrough;
