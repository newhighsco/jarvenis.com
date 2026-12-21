import { base, compose } from '@newhighsco/press-start/config'
import { NextConfig } from 'next'
import withMdx from 'next-mdx-frontmatter'
import sourcebit from 'sourcebit'
import sourcebitConfig from './sourcebit.config'

sourcebit.fetch(sourcebitConfig, { cache: false, quiet: true })

const nextConfig: NextConfig = {
  ...base,
  images: {
    ...base.images,
    remotePatterns: [
      new URL('https://i.ytimg.com/**'),
      new URL('https://mockup-api.teespring.com/**')
    ]
  }
}

export default compose(withMdx({ extension: /\.mdx?$/ })(nextConfig))
