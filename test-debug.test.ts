import { describe, it, expect } from 'vitest';
import { createInMemoryPublicationsRepo } from './src/server/sinta-authors-core';

describe('debug', () => {
  it('test', async () => {
    const repo = createInMemoryPublicationsRepo();
    const authorId = 1;
    await repo.bulkInsertPublications([
      { authorId, sintaId: 101, authorName: 'A', title: 'Pub 1', year: 2020 } as any,
      { authorId, sintaId: 102, authorName: 'A', title: 'Pub 2', year: 2022 } as any,
      { authorId, sintaId: 103, authorName: 'A', title: 'Pub 3', year: 2021 } as any,
    ]);

    const result = await repo.listPublicationsByAuthorId({ authorId, limit: 2, offset: 0 });
    console.log('Result items length:', result.items.length);
    expect(result.items).toHaveLength(2);
  });
});
