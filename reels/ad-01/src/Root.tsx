import { Composition } from 'remotion'
import { Ad } from './Ad'
export const Root = () => <Composition id="Ad" component={Ad} durationInFrames={630} fps={30} width={1080} height={1920} />
