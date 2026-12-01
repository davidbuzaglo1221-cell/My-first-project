import { Composition } from 'remotion'
import { Ad } from './Ad'
import { Ad2, AD2_FRAMES } from './Ad2'
export const Root = () => (
  <>
    <Composition id="Ad" component={Ad} durationInFrames={630} fps={30} width={1080} height={1920} />
    <Composition id="Ad2" component={Ad2} durationInFrames={AD2_FRAMES} fps={30} width={1080} height={1920} />
  </>
)
