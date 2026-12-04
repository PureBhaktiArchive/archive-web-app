/*!
 * sri sri guru gaurangau jayatah
 */

const { categorizeLanguages } = require('../languages');
const { formatReducedPrecisionDate } = require('../reduced-precision-date');

// Preview sets this to its Algolia record cap; when unset, do not truncate search topics.
const ALGOLIA_RECORD_SIZE_MARGIN_BYTES = 500;
const TOPICS_TRUNCATION_MARK = '…';

/**
 * Keeps generated search records below the configured Algolia record size limit.
 * A margin accounts for differences in how the API measures size.
 * @param {AudioForSearch} record
 * @param {number} recordSizeLimitBytes
 * @returns {AudioForSearch}
 */
const fitRecordToAlgoliaLimit = (record, recordSizeLimitBytes) => {
  const maxRecordBytes =
    recordSizeLimitBytes - ALGOLIA_RECORD_SIZE_MARGIN_BYTES;
  const getSize = (candidate) =>
    Buffer.byteLength(JSON.stringify(candidate), 'utf8');
  const originalSize = getSize(record);

  if (originalSize <= maxRecordBytes) return record;

  const topicCharacters = Array.from(record.topics ?? '');
  const fits = (length) => {
    const topics = `${topicCharacters
      .slice(0, length)
      .join('')
      .trimEnd()}${TOPICS_TRUNCATION_MARK}`;

    return (
      getSize({
        ...record,
        topics,
      }) <= maxRecordBytes
    );
  };

  if (!fits(0)) {
    const minimumSize = getSize({ ...record, topics: '' });
    throw new Error(
      `Algolia record ${record.objectID} is ${minimumSize} bytes without topics, exceeding the configured ${recordSizeLimitBytes}-byte limit`
    );
  }

  let low = 0;
  let high = topicCharacters.length;

  while (low < high) {
    const middle = Math.ceil((low + high) / 2);

    if (fits(middle)) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  let topics = topicCharacters.slice(0, low).join('').trimEnd();
  const lastLineBreak = topics.lastIndexOf('\n');
  const lastSpace = topics.lastIndexOf(' ');
  const boundary = lastLineBreak > 0 ? lastLineBreak : lastSpace;

  if (boundary > 0) {
    topics = topics.slice(0, boundary).trimEnd();
  }

  const fittedRecord = {
    ...record,
    topics: `${topics}${TOPICS_TRUNCATION_MARK}`,
  };
  const fittedSize = getSize(fittedRecord);

  if (fittedSize > maxRecordBytes) {
    throw new Error(
      `Algolia record ${record.objectID} is ${fittedSize} bytes after truncating topics, exceeding the configured ${recordSizeLimitBytes}-byte limit`
    );
  }

  console.warn(
    `[Algolia] Truncated topics for audio ${record.objectID}: ${originalSize} -> ${fittedSize} bytes`
  );

  return fittedRecord;
};

/**
 * This JS template saves the audios data for the search index.
 * The output file is used in the deployment process only, see `deployment.yaml`.
 * Using the class option to specify the permalink: https://www.11ty.dev/docs/languages/javascript/#permalinks.
 *
 * Placing the file into the `public` directory in order to make sure Vite copies it verbatim (https://vitejs.dev/guide/assets#the-public-directory).
 * The inner directory name starts with a dot to be ignored by the Firebase deployment (https://firebase.google.com/docs/hosting/full-config#ignore).
 */
class Renderer {
  data() {
    return {
      permalink: 'public/.search/audios.json',
    };
  }

  /**
   * Transforms the audios data from the CMS
   * @param {EleventyGlobalData} data
   */
  render({ audios }) {
    const configuredRecordSizeLimit = process.env.ALGOLIA_MAX_RECORD_SIZE_BYTES;
    const recordSizeLimitBytes = configuredRecordSizeLimit
      ? Number(configuredRecordSizeLimit)
      : undefined;

    if (
      recordSizeLimitBytes !== undefined &&
      (!Number.isSafeInteger(recordSizeLimitBytes) ||
        recordSizeLimitBytes <= ALGOLIA_RECORD_SIZE_MARGIN_BYTES)
    ) {
      throw new Error(
        'ALGOLIA_MAX_RECORD_SIZE_BYTES must be an integer greater than the 500-byte safety margin'
      );
    }

    return JSON.stringify(
      audios.map((audio) => {
        /**
         * Explicitly listing all the required members instead of a spread operator
         * to avoid extraneous properties to get into the search index
         * @return {AudioForSearch}
         **/
        const {
          id,
          title,
          topics,
          date,
          dateUncertain,
          timeOfDay,
          location,
          locationUncertain,
          category,
          percentage,
          soundQualityRating,
          languages,
          otherSpeakers,
          duration,
          transcript,
        } = audio;

        const record = {
          objectID: id.toString(),
          fileId: id,
          title,
          topics,
          date,
          dateUncertain,
          timeOfDay,
          location,
          locationUncertain,
          category,
          percentage,
          soundQualityRating,
          languages,
          otherSpeakers,
          duration,
          year: +date?.substring(0, 4),
          dateForHumans: formatReducedPrecisionDate(date),
          languageCategory: categorizeLanguages(languages),
          transcriptPresent: !!transcript?.trim(),
        };

        return recordSizeLimitBytes === undefined
          ? record
          : fitRecordToAlgoliaLimit(record, recordSizeLimitBytes);
      })
    );
  }
}

module.exports = Renderer;
