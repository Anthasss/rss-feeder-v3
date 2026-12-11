import { createInMemoryPublicationsRepo } from './src/server/sinta-authors-core';

async function main() {
  const repo = createInMemoryPublicationsRepo();
  const authorId = 1;
  await repo.bulkInsertPublications([
    { authorId, sintaId: 101, authorName: 'A', title: 'Pub 1', year: 2020 },
    { authorId, sintaId: 102, authorName: 'A', title: 'Pub 2', year: 2022 },
    { authorId, sintaId: 103, authorName: 'A', title: 'Pub 3', year: 2021 },
  ] as any);

  const result = await repo.listPublicationsByAuthorId({ authorId, limit: 2, offset: 0 });
  console.log('Result:', JSON.stringify(result, null, 2));
}
main();
