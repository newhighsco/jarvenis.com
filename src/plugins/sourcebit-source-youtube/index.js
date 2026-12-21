const fetch = require('node-fetch')
const { parseStringPromise } = require('xml2js')

const feedUrl = channelId =>
  `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`

const SOURCE = 'sourcebit-source-youtube'

module.exports.name = SOURCE

module.exports.getSetup = ({ currentOptions, inquirer, ora }) => {
  const questions = [
    {
      type: 'input',
      name: 'channelId',
      message: 'What is your YouTube channel ID?',
      validate: value =>
        value.length > 0 ? true : 'Channel ID cannot be empty',
      default: currentOptions.channelId
    }
  ]

  return async () => {
    const answers = await inquirer.prompt(questions)
    const url = feedUrl(answers.channelId)
    const spinner = ora(`Looking for YouTube channel feed ${url}`).start()

    try {
      await fetch(url)
    } catch (error) {
      spinner.fail()

      return module.exports.getSetup({ currentOptions, inquirer, ora })()
    }

    spinner.succeed()

    return answers
  }
}

module.exports.getOptionsFromSetup = ({ answers }) => {
  return { channelId: answers.channelId }
}

module.exports.options = {
  watch: { default: false, runtimeParameter: 'watch' },
  channelId: { default: null }
}

module.exports.bootstrap = async ({
  getPluginContext,
  options,
  log,
  setPluginContext
}) => {
  const context = getPluginContext()

  if (context?.entries) {
    log(`Loaded ${context.entries.length} entries from cache`)
  } else {
    try {
      let body
      const entries = await fetch(feedUrl(options.channelId))
        .then(async response => {
          if (!response.ok) {
            return []
          }

          body = await response.text()

          const { feed } = await parseStringPromise(body, {
            explicitArray: false,
            mergeAttrs: true
          })

          return feed.entry
        })
        .catch(error => log([error, body].join(':'), 'warn'))

      setPluginContext({
        assets: entries.map(({ 'yt:videoId': id }) => ({
          id,
          url: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
        })),
        entries
      })
    } catch (error) {
      console.error(error)
    }
  }

  if (options.watch) {
    console.error('Watch mode is not supported at this time')
  }
}

module.exports.transform = ({ data, getPluginContext }) => {
  const { assets, entries } = getPluginContext()

  const model = {
    source: SOURCE,
    modelName: 'video',
    modelLabel: 'YouTube Video'
  }

  const normalizedEntries = entries
    .sort((a, b) => b.published - a.published)
    .map(
      ({
        'yt:videoId': id,
        link: { href },
        title,
        published: createdAt,
        updated: updatedAt
      }) => ({
        id,
        href,
        title,
        image: assets.find(asset => asset.id === id).url,
        __metadata: { ...model, id, createdAt, updatedAt }
      })
    )

  const normalizedAssets = assets.map(({ id, url }) => ({
    contentType: 'image/jpeg',
    fileName: `youtube/${id}.jpg`,
    url,
    __metadata: { ...model, modelName: '__asset', modelLabel: 'Asset', id }
  }))

  return {
    ...data,
    models: data.models.concat(model),
    objects: data.objects.concat(normalizedEntries, normalizedAssets)
  }
}
