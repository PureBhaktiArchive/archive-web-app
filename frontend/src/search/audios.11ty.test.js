/*!
 * sri sri guru gaurangau jayatah
 */

const Renderer = require('./audios.11ty.js');

const createAudio = (topics) => ({
  id: 599,
  title: 'Test audio',
  topics,
  date: '1996-04-02',
  dateUncertain: false,
  timeOfDay: '',
  location: '',
  locationUncertain: false,
  category: '',
  percentage: 1,
  soundQualityRating: '',
  languages: ['English'],
  otherSpeakers: [],
  duration: 3600,
  transcript: 'Some transcript text',
});

const renderAudio = (audio) =>
  JSON.parse(
    new Renderer().render(
      /** @type {EleventyGlobalData} */ ({ audios: [audio] })
    )
  )[0];

const withRecordSizeLimit = (limit, callback) => {
  const originalLimit = process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES;

  if (limit === undefined) {
    delete process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES;
  } else {
    process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES = limit;
  }

  try {
    return callback();
  } finally {
    if (originalLimit === undefined) {
      delete process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES;
    } else {
      process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES = originalLimit;
    }
  }
};

describe('Audio search records', () => {
  it('leaves topics intact when the record is below the Algolia size limit', () => {
    const topics = 'Short list of topics';

    expect(renderAudio(createAudio(topics)).topics).toBe(topics);
  });

  it('does not reduce record size when no limit is configured', () => {
    const topics = 'Topic विषय 🎧\n'.repeat(3000);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const record = withRecordSizeLimit(undefined, () =>
        renderAudio(createAudio(topics))
      );

      expect(record.topics).toBe(topics);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('treats an empty environment value as no configured limit', () => {
    const topics = 'Topic विषय 🎧\n'.repeat(3000);

    const record = withRecordSizeLimit('', () =>
      renderAudio(createAudio(topics))
    );

    expect(record.topics).toBe(topics);
  });

  it('truncates oversized topics to keep the serialized record within the limit', () => {
    const topics = 'Topic विषय 🎧\n'.repeat(3000);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const record = withRecordSizeLimit('10000', () =>
        renderAudio(createAudio(topics))
      );
      const size = Buffer.byteLength(JSON.stringify(record), 'utf8');

      expect(size).toBeLessThanOrEqual(9500);
      expect(record.topics.endsWith('…')).toBe(true);
      expect(record.topics.length).toBeLessThan(topics.length);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('[Algolia] Truncated topics for audio 599:')
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('fails with the record ID if fields other than topics exceed the size limit', () => {
    const audio = createAudio('');
    audio.title = 'x'.repeat(10_000);

    expect(() =>
      withRecordSizeLimit('10000', () => renderAudio(audio))
    ).toThrow(/Algolia record 599 is \d+ bytes without topics/);
  });
});
