export const about = {
  name: 'core-no-comments',
  rule: 'No comments of any kind (//, /* */, ///, //!): names, tests and error messages carry the reasons, and the commit carries the rest.',
};

export function check(path, { comments }) {
  return comments.map(({ line }) => ({ line, message: 'holds a comment; say it with a name, a test or the commit instead' }));
}
