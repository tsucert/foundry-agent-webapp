namespace WebApp.Api.Services;

/// <summary>
/// Decides which Foundry conversations belong to the signed-in user.
/// </summary>
/// <remarks>
/// On-behalf-of calls Foundry with the user's token, so the service list is already
/// that user's. Managed identity shares one Foundry identity across every signed-in
/// user, so those conversations are tagged with the Entra object id at creation and
/// the list is filtered here.
/// </remarks>
public static class ConversationAccess
{
    public const string UserIdMetadataKey = "userId";

    /// <summary>
    /// Managed-identity mode with a signed-in user must filter. OBO and local dev
    /// (no user id) use the Foundry list as returned.
    /// </summary>
    public static bool RestrictsToSignedInUser(bool useOnBehalfOf, string? userId) =>
        !useOnBehalfOf && !string.IsNullOrEmpty(userId);

    /// <summary>
    /// A conversation appears in the signed-in user's list only when this app
    /// tagged it with that user's object id. Untagged conversations have no owner.
    /// </summary>
    public static bool IsVisibleToUser(IDictionary<string, string>? metadata, string userId)
    {
        if (string.IsNullOrEmpty(userId))
            return false;

        return metadata != null
            && metadata.TryGetValue(UserIdMetadataKey, out var owner)
            && string.Equals(owner, userId, StringComparison.Ordinal);
    }

    /// <summary>
    /// Opening by id is allowed for untagged conversations (older chats and Flow links).
    /// A tag for a different user is rejected when the app is not in OBO mode.
    /// </summary>
    public static bool CanOpen(IDictionary<string, string>? metadata, string? userId, bool useOnBehalfOf)
    {
        if (!RestrictsToSignedInUser(useOnBehalfOf, userId))
            return true;

        if (metadata != null
            && metadata.TryGetValue(UserIdMetadataKey, out var owner)
            && !string.IsNullOrEmpty(owner))
        {
            return string.Equals(owner, userId, StringComparison.Ordinal);
        }

        return true;
    }
}
